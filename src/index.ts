/**
 * @numen-labs/mo7ami-legal-math
 *
 * Citation-backed math engines + Legal Anchors Registry for Moroccan law.
 *
 * Top-level surface:
 *
 *   import {
 *     // Legal Anchors Registry (flattened — every named export
 *     // from the registry is available at the root of the package)
 *     SEVERANCE_BRACKETS, IR_BRACKETS_2026, SMIG_META,
 *     HONORAIRES_BRACKETS,
 *
 *     // Calculator namespaces (avoid name-collisions on shared
 *     // helpers like `detectRedZones` and `toMcpResponse`)
 *     severance, notary, tax,
 *   } from '@numen-labs/mo7ami-legal-math';
 *
 *   const result = severance.computeSeverance({ ...inputs });
 *
 * For the design rationale see the README and the companion whitepaper
 * at https://mo7ami.ai/research/mcp-whitepaper
 */

// Flatten the Legal Anchors Registry to the package root.
export * from './legal-anchors';

// Namespace each calculator to avoid colliding `toMcpResponse` /
// `detectRedZones` exports across the three modules.
export * as severance from './severance';
export * as notary from './notary';
export * as tax from './tax';
