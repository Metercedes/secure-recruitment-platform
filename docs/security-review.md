# Recruitment application assessment

The baseline is revision [80b55a0](https://github.com/Metercedes/secure-recruitment-platform/commit/80b55a0), the parent of the original remediation. This static review counts twelve recorded findings. The first two share an identity trust boundary. The CSRF entry describes a requirement introduced by adopting cookie authentication. Build hygiene is included in the count.

| ID | Baseline observation | Control and evidence |
| --- | --- | --- |
| F-01 | The API accepted a caller-supplied account name as authenticated identity (CWE-287). | Spring authenticates credentials and persists a server-side security context. `AuthenticationBypass` checks which identity the controller sees. |
| F-02 | Administrative decisions used that untrusted identity (CWE-863). | Both the filter chain and method security require the administrator role. See `AdministrativeAccess`. |
| F-03 | Diagnostic routes exposed account records, including password hashes (CWE-200). | The routes were removed. `DebugEndpoints` checks the old route names and response content. |
| F-04 | Source code supplied shared administrative credentials (CWE-798). | Administrator creation requires explicit configuration and the password policy. See `SeededAdministrator`. |
| F-05 | Login responses distinguished failure conditions (CWE-204). | The HTTP response for a wrong password and an unknown account is the same. `AccountEnumeration` checks the body. Timing resistance has not been measured. |
| F-06 | Authentication diagnostics went to standard output (CWE-532). | The authentication path logs fixed rejection messages. This control was reviewed in source. |
| F-07 | The service generated and logged a disposable encryption key (CWE-532). | A 32-byte configured key is required. `EncryptionServiceTest` covers configuration, round trips and reading ciphertext from another instance with the same key. |
| F-08 | Cookie authentication requires a CSRF defence (CWE-352). | `CsrfProtection` checks writes. `LoginSessionTest` obtains a real CSRF cookie and submits it with the request. |
| F-09 | The session cookie configuration permitted plain HTTP (CWE-614). | The loopback check inspects HttpOnly and SameSite. HTTPS deployments must enable the Secure flag. |
| F-10 | Password change selected an account from client input (CWE-639). | `AuthController` selects the principal. `PasswordChange` checks that a second account keeps its credentials. |
| F-11 | Build products were tracked alongside source. | Review the baseline tree, current tracked paths and `.gitignore`. This is a maintenance finding. |
| F-12 | The old dependency set lacked a repeatable vulnerability check (CWE-1104). | Maven emits a CycloneDX inventory. The workflow scans it and retains the assessment. |

The original suite contained 26 tests across the HTTP security and encryption classes. Some findings require source, build or deployment evidence. The later session regression covers a valid existing session ID, successful login and a subsequent authenticated read. The [live HTTP check](../scripts/check_http.py) uses an isolated application process. It exercises ordinary requests and records response status without logging credentials.

The most consequential design change was moving identity into the server session. This also changed the browser threat model: a browser can attach a session cookie automatically, so each write now needs a CSRF token. The remaining operational constraints are in the [project overview](../README.md).
