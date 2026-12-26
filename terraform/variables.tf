variable "aws_region" {
  description = "AWS region for all resources"
  type        = string
  default     = "eu-west-2"
}

variable "aws_account_id" {
  description = "AWS account ID to deploy into. Terraform refuses to apply if the active credentials resolve to a different account."
  type        = string
}

variable "project" {
  description = "Short project identifier used to namespace resource names"
  type        = string
  default     = "jyjulianwong-yaid"
}

variable "cors_allowed_origins" {
  description = "Comma-separated exact origins allowed to call the API (the GitHub Pages site and, for local development, the Vite dev server). Empty disables cross-origin access."
  type        = string
  default     = "https://your-animal-id.jyjwong.com"
}

variable "alert_email" {
  description = "Email subscribed to the SNS topic for Lambda error alarms. Required and deliberately without a default: this repository is public, so the address comes from the ALERT_EMAIL GitHub secret."
  type        = string
}

# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

variable "language_model" {
  description = "Language model for the result and the portrait scene: openrouter/<model id>"
  type        = string
  default     = "openrouter/google/gemini-2.5-flash"
}

variable "text_to_image_model" {
  description = "Image model for the portrait: gemini/<model id>"
  type        = string
  default     = "gemini/gemini-nano-banana-3"
}

variable "openrouter_api_key" {
  description = "OpenRouter API key (stored as an SSM SecureString)"
  type        = string
  sensitive   = true
}

variable "gemini_api_key" {
  description = "Gemini API key (stored as an SSM SecureString)"
  type        = string
  sensitive   = true
}

# ---------------------------------------------------------------------------
# Sizing and limits
# ---------------------------------------------------------------------------

# The Lambda mostly waits on the two models. 512 MB starts fast and holds a selfie and a
# portrait (a few MB of base64) comfortably.
variable "lambda_memory_mb" {
  type    = number
  default = 512
}

# API Gateway HTTP APIs cut integrations off at 30 s; stay just under it.
variable "lambda_timeout_seconds" {
  type    = number
  default = 29
}

variable "api_throttle_rate" {
  description = "Steady-state requests per second allowed across the whole API"
  type        = number
  default     = 10
}

variable "api_throttle_burst" {
  description = "Burst requests allowed across the whole API"
  type        = number
  default     = 20
}

variable "portrait_throttle_rate" {
  description = "Steady-state POST /v1/portrait requests per second across all visitors. This is the route that spends money on image generation. One visitor makes three requests at once (animal, dog, cat), so this allows about one visitor per second."
  type        = number
  default     = 3
}

variable "portrait_throttle_burst" {
  description = "Burst POST /v1/portrait requests across all visitors: three visitors starting at the same moment"
  type        = number
  default     = 9
}
