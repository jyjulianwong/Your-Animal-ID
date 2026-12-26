"""Who may use the API. Everyone else gets a bare 403 and no explanation.

Every request passes through `check`. A refused request gets an empty "Forbidden" with
status 403, whatever the reason: nothing says that it was the address, the country or a
rule, so there is nothing to probe. The client shows its own generic 403 page.

To add a restriction: write a function that takes the caller's IP and returns True to refuse
it, and add the function to `RULES`.
"""

import ipaddress
import logging
from collections.abc import Awaitable, Callable
from functools import lru_cache

from fastapi import FastAPI, Request, Response
from fastapi.responses import PlainTextResponse
from geoip2fast import GeoIP2Fast

logger = logging.getLogger(__name__)

# --- Policy ----------------------------------------------------------------------------------

ALLOWED_COUNTRIES = frozenset({"GB"})  # ISO 3166-1 alpha-2

# Open to everyone. The deploy workflow's health check runs on GitHub runners outside the UK.
EXEMPT_PATHS = frozenset({"/v1/health"})


# --- Rules -----------------------------------------------------------------------------------


@lru_cache(maxsize=1)
def _geoip() -> GeoIP2Fast:
    return GeoIP2Fast()


def country_of(ip: str) -> str | None:
    """Offline lookup, so visitor IPs are never sent to a third party.

    The bundled database is IPv4 only (GeoLite2). API Gateway is IPv4 only unless dual-stack
    is turned on; replace this function before doing that.
    """
    code = str(_geoip().lookup(ip).country_code)
    return code if len(code) == 2 and code.isalpha() else None


def outside_allowed_countries(ip: str) -> bool:
    """True for anything not known to be in an allowed country, including unknown addresses."""
    try:
        # Loopback and private addresses only occur in local development and tests; API Gateway
        # always reports the caller's public address.
        if not ipaddress.ip_address(ip).is_global:
            return False
    except ValueError:
        return True
    return country_of(ip) not in ALLOWED_COUNTRIES


Rule = Callable[[str], bool]

RULES: tuple[Rule, ...] = (outside_allowed_countries,)


def refused(ip: str) -> bool:
    return any(rule(ip) for rule in RULES)


# --- HTTP ------------------------------------------------------------------------------------


def apply_restrictions(app: FastAPI) -> None:
    """Call before adding CORS middleware, so that CORS wraps this and the browser is allowed
    to read the status of a refusal."""

    @app.middleware("http")
    async def restrict(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        if request.url.path not in EXEMPT_PATHS:
            # Mangum fills this from API Gateway's sourceIp. Never read it from a request
            # header such as X-Forwarded-For, which the caller controls.
            ip = request.client.host if request.client else ""
            if refused(ip):
                logger.info("request refused")
                return PlainTextResponse("Forbidden", status_code=403)
        return await call_next(request)
