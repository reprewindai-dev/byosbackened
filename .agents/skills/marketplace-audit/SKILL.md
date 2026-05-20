---
name: marketplace-audit
description: Audits marketplace listings and vendor submissions for compliance with Veklom's governance, versioning, and evidence rules. Use when onboarding a vendor or reviewing a new tool.
---

# Marketplace-Audit Skill

This skill helps you inspect marketplace listings and ensure they meet Veklom's governance standards before publication.

## When to use this skill

- When a vendor submits a new listing or updates an existing one.
- When you need to check compliance tags (e.g. HIPAA, PCI), evidence requirements, or security notes.
- When reviewing upgrade safety before automatically deploying an updated tool.

## How to use it

1. **Identify Listing Scope**
   - Get the listing's unique ID.
   - Read its metadata: name, category, description, version, evidence requirements, dependency list, associated policy tags, and vendor details.

2. **Check Governance Tags**
   - Validate that all required policy tags are present and meaningful.
   - Ensure the description does not claim unsupported compliance or performance.
   - Required tags per category:
     - `healthcare`: HIPAA, HITECH, HL7-FHIR minimum
     - `finance`: PCI-DSS, SOX, AML-KYC minimum
     - `insurance`: Solvency II, GDPR minimum
     - `general`: SOC2, GDPR minimum

3. **Evidence & Replay**
   - Verify that the listing defines evidence requirements (logs, replay bundles).
   - Ensure that it writes replayable artifacts to the archive when executed.
   - Confirm evidence retention period matches the vertical's requirements.

4. **Security & Privacy**
   - Confirm no secret keys or PII are hard-coded in templates.
   - Ensure proper segregation of tenant data.
   - Check that API calls go through Veklom's governed routing layer, not direct external calls.

5. **Approve or Reject**
   - Flag issues (missing tags, unsupported compliance claims, security violations).
   - If everything passes, mark the listing as **approved** and ready to publish.
   - Otherwise, return a detailed `AuditReport` to the vendor specifying required changes.

6. **Record the Audit**
   - Save an `AuditReport` to logs for traceability.
   - Include listing ID, audit result, issues found, and recommendations.

## Best Practices

- Use standard checklists for each listing category (tool, pipeline, model).
- Always capture an audit hash and reason in your report.
- Avoid auto-publishing; require at least one human approval in regulated industries.
- Re-audit on every version bump, not just initial submission.

## AuditReport Schema

```json
{
  "audit_id": "uuid",
  "listing_id": "string",
  "listing_version": "semver",
  "vendor_id": "string",
  "result": "APPROVED" | "REJECTED" | "PENDING_CHANGES",
  "governance_tags_valid": true,
  "evidence_requirements_met": true,
  "security_issues": [],
  "missing_tags": [],
  "recommendations": [],
  "audit_hash": "sha256",
  "audited_by": "agent" | "human",
  "audited_at": "ISO8601 timestamp"
}
```

## Checklist

### Governance
- [ ] Policy tags present and valid for listing category
- [ ] No unsupported compliance claims in description
- [ ] Version number follows semver
- [ ] Vendor ID and contact verified

### Evidence
- [ ] Evidence requirements defined
- [ ] Replay bundle format documented
- [ ] Retention period specified and compliant

### Security
- [ ] No hardcoded secrets or PII
- [ ] Tenant data segregation confirmed
- [ ] All external calls routed through Veklom layer
- [ ] Rate limits and quota defined

### Publication
- [ ] Human approval obtained (regulated categories)
- [ ] Audit hash recorded
- [ ] AuditReport stored in evidence archive
