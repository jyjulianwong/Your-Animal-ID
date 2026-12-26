from fastapi.testclient import TestClient

from tests.conftest import UK_IP, US_IP
from yaid.server.app import app


def test_uk_addresses_are_let_in(client: TestClient) -> None:
    assert client.get("/v1/questions").status_code == 200


def test_everyone_else_gets_a_bare_403() -> None:
    with TestClient(app, client=(US_IP, 50000)) as outside:
        for path in ("/v1/questions", "/v1/docs"):
            response = outside.get(path)
            assert response.status_code == 403
            assert response.text == "Forbidden"
        post = outside.post("/v1/analyze", json={})
        assert post.status_code == 403 and post.text == "Forbidden"


def test_unparseable_addresses_are_refused() -> None:
    with TestClient(app, client=("not-an-ip", 1)) as odd:
        assert odd.get("/v1/questions").status_code == 403


def test_health_is_open_to_all_for_the_deploy_check() -> None:
    with TestClient(app, client=(US_IP, 50000)) as outside:
        assert outside.get("/v1/health").status_code == 200


def test_the_refusal_says_nothing_about_why() -> None:
    with TestClient(app, client=(US_IP, 50000)) as outside:
        response = outside.get("/v1/questions", headers={"accept": "text/html"})
        text = (response.text + str(dict(response.headers))).lower()
        assert not any(w in text for w in ("region", "country", "uk", "united kingdom", "ip"))
        assert UK_IP not in text
