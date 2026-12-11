# Round 1: APIs and services

Add these as category **E. API & delivery**.

- **Who calls it?** your own apps only · partners you know · any developer (public API) · other services inside one company
- **How do callers prove who they are?** API keys · OAuth for users · signed requests between services · no auth (public data)
- **Shape?** REST + JSON · GraphQL · RPC (gRPC, tRPC) · events and webhooks mostly
- **Versioning?** none yet · in the URL (/v1) · in a header · never break callers: additive only
- **Limits?** none · per key rate limits · quotas per plan · billing per use
- **Docs for callers?** none · generated reference (OpenAPI) · reference + guides · a developer portal with keys
- **Webhooks out?** none · a few events · many, with retries and signing · callers subscribe themselves
- **How fast and how available?** best effort · answers under a second · high availability (an outage costs money) · strict SLAs with customers
- **Where does it run?** a serverless platform · containers on a cloud · the client's servers · next to an existing system

Interface proof (`proof-ladder` skill): integration tests against the running service, with recorded requests and responses.
