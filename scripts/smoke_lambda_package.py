"""Calls the Lambda handler from an unpacked build, with nothing else on the import path.

    uv run --no-project --python 3.12 python -I scripts/smoke_lambda_package.py build/package

Catches what the full development environment hides: a dependency's missing package metadata
(importlib.metadata reads *.dist-info at import time), a missing data file, a wrong platform
wheel. Runs on Linux x86_64 (the Lambda platform), so it works in CI, not on a Mac. No model
is called: the checks stop at what needs no key.
"""

import json
import sys

UK_IP = "81.2.69.142"
US_IP = "8.8.8.8"


def event(method: str, path: str, ip: str = UK_IP) -> dict[str, object]:
    return {
        "version": "2.0",
        "routeKey": "$default",
        "rawPath": path,
        "rawQueryString": "",
        "headers": {"content-type": "application/json"},
        "requestContext": {
            "http": {"method": method, "path": path, "sourceIp": ip, "protocol": "HTTP/1.1"},
            "stage": "$default",
            "requestId": "smoke",
            "domainName": "localhost",
            "time": "",
            "timeEpoch": 0,
            "accountId": "0",
            "apiId": "smoke",
        },
        "body": None,
        "isBase64Encoded": False,
    }


def main(package_dir: str) -> int:
    sys.path.insert(0, package_dir)
    from yaid.server.main import handler  # noqa: E402

    failed = 0

    def check(name: str, request: dict[str, object], status: int, body_ok: object) -> None:
        nonlocal failed
        response = handler(request, None)
        good = response["statusCode"] == status and bool(body_ok(response["body"]))  # type: ignore[operator]
        print(f"{'ok  ' if good else 'FAIL'} {name} -> {response['statusCode']}")
        failed += not good

    check(
        "GET /v1/health", event("GET", "/v1/health"), 200, lambda b: json.loads(b)["status"] == "ok"
    )
    check(
        "GET /v1/questions",
        event("GET", "/v1/questions"),
        200,
        lambda b: len(json.loads(b)["questions"]) == 16,
    )
    check(
        "GET /v1/questions from outside the UK",
        event("GET", "/v1/questions", ip=US_IP),
        403,
        lambda b: b == "Forbidden",
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "build/package"))
