"""Check the deliverable for Apache Tribes before issuing a version-specific VEX statement."""

import io
import json
import sys
import zipfile
from pathlib import Path


def inspect(jar):
    with zipfile.ZipFile(jar) as archive:
        for name in archive.namelist():
            if "org/apache/catalina/tribes/" in name:
                raise SystemExit("Tribes is packaged. Review CVE-2026-133325 before issuing VEX.")
            if name.lower().endswith(".jar"):
                inspect(io.BytesIO(archive.read(name)))


if __name__ == "__main__":
    jar = Path(sys.argv[1])
    with zipfile.ZipFile(jar) as app:
        reviewed_version = "BOOT-INF/lib/tomcat-embed-core-11.0.29.jar" in app.namelist()
    if reviewed_version:
        inspect(jar)
    statement = {
        "@context": "https://openvex.dev/ns/v0.2.0",
        "@id": "urn:uuid:b364740d-738a-4a15-8c05-144bbc8cd08d",
        "author": "secure-recruitment-platform maintainers",
        "timestamp": "2026-11-30T00:00:00Z",
        "version": 1,
        "statements": [{
            "vulnerability": {"name": "CVE-2026-133325"},
            "products": [{"@id": "pkg:maven/org.apache.tomcat.embed/tomcat-embed-core@11.0.29?type=jar"}],
            "status": "not_affected",
            "justification": "vulnerable_code_not_present",
            "impact_statement": "The packaged application and its nested JARs contain no Apache Tribes classes."
        }]
    }
    if not reviewed_version:
        statement["statements"] = []
    print(json.dumps(statement, indent=2))
