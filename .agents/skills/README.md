# Veklom Agent Skills

This directory contains workspace-scoped agent skills for the Veklom Platform.
Each skill lives in its own folder and contains a `SKILL.md` with YAML front matter
and full execution instructions.

## Available Skills

| Skill | Folder | Purpose |
|---|---|---|
| **runtime-guard** | `runtime-guard/` | Pre-flight verification before any live execution |
| **marketplace-audit** | `marketplace-audit/` | Audits vendor listings for governance compliance |
| **pipeline-deployer** | `pipeline-deployer/` | Deploys and monitors GPC-defined pipelines |

## How Skills Are Discovered

Agents running within Veklom discover skills by reading the `name` and `description`
fields in each `SKILL.md` YAML front matter. The agent selects the appropriate skill
automatically based on the task context — no manual invocation required.

## Adding a New Skill

1. Create a new folder under `.agents/skills/your-skill-name/`
2. Add a `SKILL.md` with YAML front matter (`name`, `description`) and full instructions
3. Optionally add helper scripts under `scripts/`
4. Keep the YAML front matter short and precise — the agent chooses skills based on it

## Skill Interaction Map

```
User Task
    │
    ▼
Runtime Guard (pre-flight)
    │
    ├── CLEAR ──► Pipeline Deployer (execute)
    │                   │
    │                   ▼
    │             Marketplace Audit (if vendor listing involved)
    │                   │
    │                   ▼
    │             Evidence Bundle (archive)
    │
    └── BLOCKED ─► DecisionFrame logged, human notified
```
