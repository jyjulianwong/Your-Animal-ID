terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
}

provider "aws" {
  region              = var.aws_region
  allowed_account_ids = [var.aws_account_id]
}

locals {
  global_prefix = "${var.aws_account_id}-${var.project}" # S3 bucket (globally scoped)
  scoped_prefix = var.project
}

# ---------------------------------------------------------------------------
# S3: deployment artifacts. CI uploads the Lambda zip here and points the function at it.
# ---------------------------------------------------------------------------

resource "aws_s3_bucket" "artifacts" {
  bucket = "${local.global_prefix}-artifacts"
}

resource "aws_s3_bucket_versioning" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "artifacts" {
  bucket                  = aws_s3_bucket.artifacts.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id
  rule {
    id     = "expire-old-artifacts"
    status = "Enabled"
    filter {}
    noncurrent_version_expiration {
      noncurrent_days = 14
    }
  }
}

# ---------------------------------------------------------------------------
# SSM: the two model keys. SecureString parameters cannot be empty.
# ---------------------------------------------------------------------------

resource "aws_ssm_parameter" "openrouter_api_key" {
  name        = "/${local.scoped_prefix}/openrouter_api_key"
  type        = "SecureString"
  value       = var.openrouter_api_key == "" ? "unset" : var.openrouter_api_key
  description = "OpenRouter API key for the language model"
}

resource "aws_ssm_parameter" "gemini_api_key" {
  name        = "/${local.scoped_prefix}/gemini_api_key"
  type        = "SecureString"
  value       = var.gemini_api_key == "" ? "unset" : var.gemini_api_key
  description = "Gemini API key for the image model"
}

# ---------------------------------------------------------------------------
# IAM: the Lambda reads its two keys and writes logs. No data stores: nothing is kept.
# ---------------------------------------------------------------------------

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "lambda" {
  name               = "${local.scoped_prefix}-lambda-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

data "aws_iam_policy_document" "lambda_permissions" {
  statement {
    sid       = "ReadModelKeys"
    effect    = "Allow"
    actions   = ["ssm:GetParameter"]
    resources = [aws_ssm_parameter.openrouter_api_key.arn, aws_ssm_parameter.gemini_api_key.arn]
  }

  statement {
    sid       = "DecryptModelKeys"
    effect    = "Allow"
    actions   = ["kms:Decrypt"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["ssm.${var.aws_region}.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "lambda_permissions" {
  name   = "${local.scoped_prefix}-lambda-permissions"
  role   = aws_iam_role.lambda.id
  policy = data.aws_iam_policy_document.lambda_permissions.json
}

# ---------------------------------------------------------------------------
# Lambda (zip). The real, dependency-inclusive zip is built by scripts/package_lambda.sh and
# pushed by CI via update-function-code; Terraform only creates the function with a stub so
# the first apply succeeds.
# ---------------------------------------------------------------------------

data "archive_file" "placeholder" {
  type        = "zip"
  output_path = "${path.module}/.placeholder-lambda.zip"
  source {
    filename = "placeholder.py"
    content  = "def handler(event, context):\n    return {'statusCode': 503, 'body': 'not deployed yet'}\n"
  }
}

resource "aws_lambda_function" "api" {
  function_name    = "${local.scoped_prefix}-server"
  role             = aws_iam_role.lambda.arn
  runtime          = "python3.12"
  architectures    = ["x86_64"]
  handler          = "yaid.server.main.handler"
  filename         = data.archive_file.placeholder.output_path
  source_code_hash = data.archive_file.placeholder.output_base64sha256
  timeout          = var.lambda_timeout_seconds
  memory_size      = var.lambda_memory_mb

  environment {
    variables = {
      YAID_AWS_REGION           = var.aws_region
      YAID_CORS_ALLOWED_ORIGINS = var.cors_allowed_origins
      YAID_LOG_LEVEL            = "INFO"
      YAID_LANGUAGE_MODEL       = var.language_model
      YAID_TEXT_TO_IMAGE_MODEL  = var.text_to_image_model
      YAID_SSM_OPENROUTER_PARAM = aws_ssm_parameter.openrouter_api_key.name
      YAID_SSM_GEMINI_PARAM     = aws_ssm_parameter.gemini_api_key.name
    }
  }

  lifecycle {
    # CI updates the code; Terraform must not revert it to the stub.
    ignore_changes = [filename, source_code_hash]
  }
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${aws_lambda_function.api.function_name}"
  retention_in_days = 30
}

# ---------------------------------------------------------------------------
# API Gateway: public HTTP API. Not a Lambda Function URL, because the AWS Organization's SCP
# denies anonymous lambda:InvokeFunctionUrl (found in Market-Regime-Detector). Throttling here
# is the first line of cost protection. The UK-only rule is in the Lambda (the API's source IP
# is the caller's real address), not here.
# ---------------------------------------------------------------------------

resource "aws_apigatewayv2_api" "api" {
  name          = "${local.scoped_prefix}-api"
  protocol_type = "HTTP"
}

resource "aws_apigatewayv2_integration" "api" {
  api_id                 = aws_apigatewayv2_api.api.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.api.invoke_arn
  payload_format_version = "2.0"
}

# The only route that spends real money, so it gets its own, much tighter throttle below.
resource "aws_apigatewayv2_route" "portrait" {
  api_id             = aws_apigatewayv2_api.api.id
  route_key          = "POST /v1/portrait"
  target             = "integrations/${aws_apigatewayv2_integration.api.id}"
  authorization_type = "NONE"
}

# Everything else, by path prefix. ANY includes the browser's CORS preflight (OPTIONS).
resource "aws_apigatewayv2_route" "v1" {
  api_id             = aws_apigatewayv2_api.api.id
  route_key          = "ANY /v1/{proxy+}"
  target             = "integrations/${aws_apigatewayv2_integration.api.id}"
  authorization_type = "NONE"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.api.id
  name        = "$default"
  auto_deploy = true

  default_route_settings {
    throttling_rate_limit  = var.api_throttle_rate
    throttling_burst_limit = var.api_throttle_burst
  }

  route_settings {
    route_key              = aws_apigatewayv2_route.portrait.route_key
    throttling_rate_limit  = var.portrait_throttle_rate
    throttling_burst_limit = var.portrait_throttle_burst
  }
}

resource "aws_lambda_permission" "apigateway" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.api.execution_arn}/*/*"
}

# ---------------------------------------------------------------------------
# Alerts: Lambda errors, to one SNS email topic.
# ---------------------------------------------------------------------------

resource "aws_sns_topic" "alerts" {
  name = "${local.scoped_prefix}-alerts"
}

resource "aws_sns_topic_subscription" "alerts_email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "errors" {
  alarm_name          = "${local.scoped_prefix}-errors"
  comparison_operator = "GreaterThanOrEqualToThreshold"
  evaluation_periods  = 1
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = 300
  statistic           = "Sum"
  threshold           = 5
  treat_missing_data  = "notBreaching"
  alarm_description   = "Five or more Lambda errors in 5 minutes"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = aws_lambda_function.api.function_name
  }
}
