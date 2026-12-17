# Rollback

The app is static files served by one nginx container. There is no database, no secret and no model service.

## Roll back or fix forward
Roll back if a page does not load, `/health` fails, or a verdict is wrong. Fix forward for copy and styling.

## Releasing (so there is something to roll back to)
```bash
git tag v0.1.0 && git push origin v0.1.0
IMAGE_TAG=v0.1.0 docker compose build
IMAGE_TAG=v0.1.0 docker compose up -d
```
Images stay on the machine that built them. No registry is set up.

## Revert the application image
```bash
IMAGE_TAG=<previous version> docker compose up -d --no-build
curl -fsS http://localhost:8080/health
```
If that image is gone: `git checkout <previous tag>` and rebuild with the same `IMAGE_TAG`.
Then open `/`, drag the start point and press "Diverge".

## Database and migrations
None. Nothing is stored, so there is nothing to back up or restore.

## Configuration
Only `FRONTEND_PORT` and `IMAGE_TAG`. Revert the value and run `docker compose up -d`.

## Fallback
There is no external service or model, so there is no fallback flag.

## Afterwards
Write down the cause and add a test for it.
