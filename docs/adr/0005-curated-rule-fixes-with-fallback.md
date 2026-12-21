# Curate plain-English fixes for common rules; fall back to raw message, never drop the Rule ID

Peppol BIS Billing 3.0 has 100+ official rule IDs (`BR-*`, `PEPPOL-EN16931-R*`). v1 maintains a curated lookup table mapping the common/likely-to-fire rules to a plain-English fix, rather than mapping all of them before shipping — the long tail would block v1 indefinitely on rules that may rarely or never fire in practice. The table is expected to grow as real failures are observed.

When a failing rule has no curated entry, the finding falls back to the validator's raw Schematron message — but every finding, mapped or not, always shows its Rule ID. Dropping the ID for unmapped rules would make the report strictly less useful than the validator's own output, defeating the point of wrapping it.
