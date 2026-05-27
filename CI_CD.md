# CI/CD Notes

The project was prepared with a practical build-and-test workflow. The most important automated checks are the frontend unit tests, coverage command, Cypress smoke test, production build, backend build, and Docker Compose build.

## Current Verification Workflow

The following commands were used during final local verification:

```bash
cd frontend
npm test
npm run test:coverage
npm run test:e2e
npm run build
```

```bash
cd backend
npm run build
```

```bash
docker compose build
docker compose up -d
curl http://localhost:8080/api/health
docker compose down
```

## GitLab CI

A simple `.gitlab-ci.yml` is provided as a baseline CI pipeline. It focuses on checks that can run without webcam hardware or Supabase runtime secrets:

- frontend unit tests
- frontend production build
- backend TypeScript build

The Cypress test and Docker Compose runtime test were kept as local/manual verification steps because they depend more heavily on the runtime environment. This keeps the CI pipeline useful without making it fragile.

## Deployment Extension

For a public VPS deployment, the pipeline can be extended with:

1. building Docker images
2. pushing images to a registry
3. connecting to the VPS through SSH
4. running `docker compose pull`
5. restarting the service with `docker compose up -d`

In a production environment, the deployment should also include:

- HTTPS through Nginx and Let's Encrypt
- firewall configuration with only required ports open
- environment variables configured on the server
- no secrets stored in the repository
