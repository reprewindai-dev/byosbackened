# The 2026 Guide to AI Agent Workflows: Level 2 Router Implementation

This document outlines the systematic upgrade of the Veklom agent fleet (120 agents) to the 2026 standard.

## 1. Workflow Architecture
All agents now follow the **Planning -> Execution -> Refinement -> Interface** loop.

### Phase 1: Planning
- Agents must decompose complex requests into discrete sub-tasks.
- Verification of available tools and permissions.
- Risk assessment (Governed by GPC).

### Phase 2: Execution
- Parallel sub-task processing.
- Error handling with automatic retry logic.
- Real-time logging to the Control Plane.

### Phase 3: Refinement
- Self-critique of output quality.
- Consistency checks against long-term memory.
- Human-in-the-Loop (HITL) triggers for high-risk decisions.

### Phase 4: Interface
- Structured JSON output delivery.
- Documentation of evidence and provenance.

## 2. Memory Systems
- **Short-term:** Working context within the session.
- **Long-term:** Persistent knowledge graph storing user preferences and previous outcomes.
- **Vector Stores:** Retrieval Augmented Generation (RAG) for deep domain expertise.

## 3. Governance & GPC Integration
- No agent may execute a Plan without a GPC-compiled signature.
- Compliance checks (HIPAA/GDPR) are enforced at the router level.
- Cost budgets are monitored per-agent in real-time.
