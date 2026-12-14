# Security policy

Please report vulnerabilities privately through **Security > Report a vulnerability** on this repository, not in a public issue.

What protects this project:

- CodeQL (`security-extended`) on every push and PR, plus weekly
- Grype scan of the container image; the build fails on fixable High or Critical issues
- Gitleaks secret scan of the full git history
- Dependency review on PRs and weekly Dependabot updates for npm, Actions and the base image
- Actions pinned to commit SHAs, least-privilege `GITHUB_TOKEN` permissions per job
- Signed build provenance and an SBOM attached to every published image
