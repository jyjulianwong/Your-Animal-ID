from mangum import Mangum

from yaid.server.app import app

# What the Lambda points at (`yaid.server.main.handler`).
handler = Mangum(app)
