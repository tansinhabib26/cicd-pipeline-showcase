# RackWatch · CI/CD pipeline showcase

[![pipeline](https://github.com/tansinhabib26/cicd-pipeline-showcase/actions/workflows/pipeline.yml/badge.svg)](https://github.com/tansinhabib26/cicd-pipeline-showcase/actions/workflows/pipeline.yml)
[![codeql](https://github.com/tansinhabib26/cicd-pipeline-showcase/actions/workflows/codeql.yml/badge.svg)](https://github.com/tansinhabib26/cicd-pipeline-showcase/actions/workflows/codeql.yml)
[![release](https://img.shields.io/github/v/release/tansinhabib26/cicd-pipeline-showcase?sort=semver)](https://github.com/tansinhabib26/cicd-pipeline-showcase/releases)
[![image](https://img.shields.io/badge/image-ghcr.io%2Ftansinhabib26%2Frackwatch-blue?logo=docker)](https://github.com/tansinhabib26/cicd-pipeline-showcase/pkgs/container/rackwatch)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)

**Live demo:** https://tansinhabib26.github.io/cicd-pipeline-showcase/

A complete, production-style CI/CD pipeline around a small but real app. Every push is linted, tested, built into a container, scanned, tested end to end, released with a semantic version, deployed to a Kubernetes staging cluster, and promoted to production after a manual approval. Everything runs on free GitHub tooling.

The app, **RackWatch**, is a data centre rack monitor: sensors post inlet temperature and humidity, and the API raises alarms against the ASHRAE A1 recommended and allowable ranges (including dew point, for condensation and static risk). It exposes Prometheus metrics, health and readiness probes, and shuts down gracefully, so the pipeline has real operational behaviour to test.

![RackWatch dashboard](docs/dashboard.png)

## The pipeline

```mermaid
flowchart LR
  subgraph CI["Every push and pull request"]
    Q[Lint · format · types]
    T[Unit + API tests<br/>Node 24 & 26<br/>coverage gate]
    H[Helm lint +<br/>kubeconform]
    S[Gitleaks<br/>secret scan]
    B[Docker build<br/>multi-stage]
    V[Grype image scan<br/>fails on High/Critical]
    E[Playwright e2e<br/>against the container]
    Q --> B
    T --> B
    H --> B
    B --> V --> E
  end
  subgraph PR["Pull requests only"]
    P[Preview site +<br/>PR comment]
    D[Dependency review<br/>+ PR title check]
  end
  subgraph CD["main branch only"]
    R[semantic-release<br/>tag + release notes]
    G[Push to GHCR<br/>amd64 + arm64<br/>SBOM + provenance]
    ST[Staging<br/>kind cluster + Helm<br/>helm test + smoke]
    A{{Manual approval}}
    PR0[Production<br/>promote same digest]
    GP[GitHub Pages<br/>live demo]
  end
  E --> P
  E --> R
  S --> R
  R --> G --> ST --> A --> PR0 --> GP
```

CodeQL (`security-extended`, TypeScript and the workflow files) runs alongside on every push, every PR and weekly. Dependabot opens grouped weekly updates for npm packages, GitHub Actions and the Docker base image, kept on Node LTS lines.

| Stage                  | Tooling                                                                         | Fails the build when                                                        |
| ---------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Quality                | ESLint, Prettier, `tsc --noEmit`                                                | lint error, unformatted file, type error                                    |
| Tests                  | Vitest + Supertest, V8 coverage                                                 | a test fails, or coverage drops below 90% lines / 85% branches              |
| Infrastructure as Code | Helm, kubeconform                                                               | the chart or rendered manifests are invalid for Kubernetes 1.33             |
| Secrets                | Gitleaks over the full history                                                  | a credential is committed                                                   |
| Container              | Docker Buildx, multi-stage, non-root, read-only FS, no npm in the runtime image | the image doesn't build                                                     |
| Vulnerabilities        | Grype, results in the Security tab                                              | a fixable High or Critical CVE is in the image                              |
| End to end             | Playwright against the real container                                           | the dashboard or API misbehaves, or the container doesn't shut down cleanly |
| Release                | semantic-release, Conventional Commits                                          | (decides the version: `fix` → patch, `feat` → minor, `!` → major)           |
| Staging                | kind, `helm upgrade --atomic`, `helm test`                                      | the rollout isn't healthy in 3 minutes (and it rolls back)                  |
| Production             | GitHub Environments                                                             | a reviewer hasn't approved                                                  |

## Run it yourself

```bash
npm ci
npm run dev                      # API + dashboard on http://localhost:8080
npm run simulate                 # in another terminal: fake rack sensors, one rack overheats
npm test                         # unit + API tests
npm run test:e2e                 # Playwright end-to-end
docker compose up --build        # app + sensor simulator + Prometheus on :9090
```

API: `POST /api/readings` `{ "rackId": "A01", "tempC": 24.5, "humidity": 45 }` · `GET /api/racks` · `GET /api/racks/:id` · `GET /api/alarms` · `GET /metrics` · `GET /healthz` · `GET /readyz`

Deploy to any Kubernetes cluster:

```bash
helm upgrade --install rackwatch deploy/helm/rackwatch \
  -f deploy/helm/rackwatch/values-production.yaml --set image.tag=stable
```

## Design decisions

These are the choices I would talk through in an interview, and why.

1. **Build once, promote the same artifact.** The image is built once on `main`, then staging and production use the same image _digest_. Production is a re-tag (`stable`), not a rebuild, so what was tested is exactly what ships.
2. **Fast feedback first, expensive checks later.** Lint, tests, Helm validation and the secret scan run in parallel in about a minute. The Docker build, CVE scan and browser tests only start once those pass.
3. **Test the container, not just the code.** End-to-end tests run against the built image with a read-only filesystem and all Linux capabilities dropped, the same way it runs in Kubernetes. The pipeline also checks that `SIGTERM` gives a clean exit, because that is what a rolling update depends on.
4. **Versions come from commit messages.** Conventional Commits plus semantic-release means nobody bumps versions by hand, and every release has generated notes. The PR title check enforces the format, since the squash-merge commit is the PR title.
5. **Supply chain security.** Third-party actions are pinned to commit SHAs (a moving tag can be hijacked), every job gets the least `GITHUB_TOKEN` permissions it needs, and published images carry an SBOM and signed build provenance (`gh attestation verify`).
6. **Real Kubernetes without a cloud bill.** Staging is an ephemeral kind cluster inside the runner. The Helm chart is production-shaped: rolling updates with zero unavailable pods, readiness and liveness probes, resource limits, a PodDisruptionBudget, an HPA in production, a NetworkPolicy and a restricted security context. Pointing the staging job at a real cluster would only change the kubeconfig.
7. **One environment per values file.** `values-staging.yaml` and `values-production.yaml` hold only the differences, so environments can't drift silently.
8. **Same rules in the browser and the server.** The alarm logic is a dependency-free module. The API uses it, and the GitHub Pages demo imports the same compiled file to simulate sensors without a backend, so the live demo can never disagree with the tested rules.
9. **Operable by default.** JSON logs, Prometheus metrics, separate liveness and readiness endpoints, and readiness turning off before shutdown so load balancers drain traffic first.

## Repository layout

```
src/            API (Express 5, TypeScript) and the shared alarm rules
public/         dashboard (plain HTML, CSS and JS)
test/           unit and API tests (Vitest + Supertest)
e2e/            Playwright tests
deploy/helm/    Helm chart with staging and production values
deploy/         Prometheus config for docker compose
.github/        workflows, Dependabot, CODEOWNERS, PR template
```

## Setup notes (one time, for a fork)

- **Settings → Pages → Source:** GitHub Actions
- **Settings → Environments → production:** add yourself as a required reviewer for the approval gate
- **Settings → Branches:** protect `main`, require the `pipeline` checks to pass

---

Tansin Habib · [GitHub](https://github.com/tansinhabib26) · MIT licence
