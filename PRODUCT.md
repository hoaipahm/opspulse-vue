# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vue 3 + Pinia + Vue Router + Bootstrap 5 + TypeScript (OOP) + Vitest; standalone frontend architecture (OOP service layer + `localStorage` persistence + deterministic synthetic sample datasets) targeting Vercel / GitHub Pages static deployment. (Confirmed by user in structured choice round; project topic `OpsPulse` inferred from VNPT-IT Frontend JD gap analysis to complement `rsa-fontend` and `sport_bki` without duplicating their domains.)

## Users

- **Frontend / Operations Engineers & Team Leads:** monitor regional service health, spot latency/error anomalies, triage incidents within SLA windows, and verify AI-assisted root-cause drafts safely.
- **Branch Deployment / QA & Support Staff:** track rollout readiness across regional sites (survey, integration, UAT, training/handover) and export clean incident/QA reports on desktop or mobile.
- **Technical Recruiters & Engineering Reviewers (evaluation context):** inspect architecture, Bootstrap 5 responsiveness, OOP domain separation, Vitest coverage, and enterprise documentation (`SRS`, `HLD/LLD`, `OpenAPI`, `Runbook`, `Release Notes`, `AI Governance`).

## Product Purpose

**OpsPulse** is a multi-branch Service Monitoring, SLA Incident Management & Safe AI Triage workbench built with Vue 3 and Bootstrap 5. Success means every core requirement of an enterprise operations portal works cleanly offline/client-side with zero broken states, responsive Bootstrap 5 ergonomics from `320px` to `1440px+`, strict OOP domain logic covered by Vitest unit/component tests, and verifiable AI safety guardrails.

## Positioning

Unlike raw AI chat wrappers that encourage pasting production logs directly into public LLMs or generic CRUD templates without business invariants, OpsPulse enforces **client-side PII/secret redaction**, **prompt-injection scanning**, **deterministic SLA breach calculation**, **CSV formula-injection protection**, and a **mandatory engineer sign-off gate** before any AI-suggested diagnosis can be committed to an incident record.

## Operating Context

- Used as an operational dashboard in browser viewports across desktop workstations and mobile devices during incident triage, daily health checks, and branch rollout reviews.
- Runs 100% standalone using pre-seeded synthetic operational datasets persisted in `localStorage` (with corrupt-storage recovery and one-click reset).
- Includes an explicit synthetic-data notice and keeps AI triage offline/deterministic by default (with optional user-supplied OpenAI-compatible endpoint strictly gated behind secret redaction).

## Capabilities and Constraints

- **Framework & UI Lock:** Vue 3 (`Composition API` + `<script setup>`), Pinia, Vue Router 4, TypeScript (`strict: true`), Bootstrap 5 + Bootstrap Icons (customized via SCSS tokens; no Tailwind CSS).
- **OOP Domain Architecture:** Class-based domain/service layer (`SlaCalculator`, `LogRedactor`, `IncidentEvaluator`, `CsvExporter`, `StorageRepository`, typed `AppError` hierarchy) decoupled from Vue presentation components.
- **Four Core Modules:**
  1. **Service Health Monitor:** Regional node status (`Healthy`, `Degraded`, `Critical`), latency/error-rate/uptime thresholds, anomaly simulation to trigger potential incident alerts.
  2. **Incident & SLA Management:** Priority (`P1`/`P2`/`P3`) SLA countdowns, multi-criteria filtering, Bootstrap validated create/edit workflows, detail offcanvas drawer, safe CSV export.
  3. **Safe AI Log Triage & Verification:** Local regex/heuristic redaction of API keys, Bearer tokens, DB URIs, emails, VN phone numbers, and internal IPs; prompt-injection detection; structured prompt builder; editable root-cause/remediation verification checklist before report commit.
  4. **Branch Rollout & Handover Tracker:** Regional deployment stage tracking (*Survey → Integration → UAT → Training & Handover*), checklist progress, and technical documentation index.
- **Evidence & Truthfulness:** All operational metrics and sample incidents are clearly labeled synthetic demonstration fixtures; no fabricated real-time server claims.

## Product Principles

1. **Redaction Before AI:** Sensitive credentials and customer PII are scrubbed client-side and inspected before leaving the user's screen.
2. **Human Accountability Over Automation:** AI outputs are editable drafts requiring explicit engineer verification, never auto-committed truth.
3. **Bootstrap Ergonomics Without Slop:** Leverage familiar, accessible Bootstrap 5 primitives elevated by restrained editorial typography, clear hierarchy, and tabular data alignment.
4. **Testable Domain Core:** Business rules live in pure TypeScript OOP classes verified by Vitest unit and component tests, independent of UI state.

## Accessibility & Inclusion

- WCAG 2.1 AA minimum contrast (`>= 4.5:1` body text, `>= 3:1` UI/large text).
- Full keyboard navigation, visible focus rings, proper `<label>` associations, semantic landmarks, non-color-only severity indicators, and `prefers-reduced-motion` compliance.
