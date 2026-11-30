# Recruitment platform security review

A university job board built with Java and Spring. The [assessment](docs/security-review.md) records twelve findings from the original implementation. It traces authentication and access control back to the reviewed source and identifies the tests or configuration that support each remediation.

The application now takes identity from a server-side session. The browser obtains a CSRF cookie before submitting a form. Successful login rotates an existing session ID. A password change uses the authenticated account and verifies its current password.

## Run locally

Use JDK 25 and Maven. Run these commands from the repository root:

```sh
export APP_ENCRYPTION_KEY="$(openssl rand -base64 32)"
mvn -f RecruitmentSystem/pom.xml spring-boot:run
```

Open <http://localhost:8098/login.html>. Registration supports employer and job seeker accounts. The demonstration keeps accounts and vacancies in memory. No administrator is created unless credentials are supplied through the environment. Set `SESSION_COOKIE_SECURE=true` when serving the application over HTTPS.

## Verify the controls

```sh
mvn -B -f RecruitmentSystem/pom.xml clean verify
python3 scripts/check_http.py RecruitmentSystem/target/recruitment-platform-1.0.0.jar
```

The Maven suite exercises authorisation, CSRF, authentication responses and encryption. Profile edits preserve the existing ciphertext if the application cannot decrypt it. The session cookie is HttpOnly. The browser reads a separate CSRF cookie to construct the request header. Both cookies use SameSite=Strict. The HTTP check starts the packaged application on a temporary loopback port, registers a synthetic user, checks response headers and cookie attributes, and verifies the session after logout.

CI runs CodeQL and scans the CycloneDX runtime inventory with Grype. Before classifying the Tomcat clustering advisory CVE-2026-133325 as inapplicable to this build, the workflow inspects the JAR and its dependencies for Apache Tribes classes. The scan report retains that decision. General request throttling, persistent storage and multi-instance session handling remain outside the demonstration.
