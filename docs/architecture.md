# Architecture

CAST Studio is a browser-only app: there is no server, no login and no database.

```
Screens (React, features/*)  ──read──►  Store (Zustand)  ──saves──►  browser localStorage
        │  user edits                       ▲      │
        └──── store actions ────────────────┘      └──► Save as file (JSON)
                                     │
                     model/operations.ts  (pure functions)
                     rules/*.ts           (pure functions: gaps, blame wording)
```

## Data model

`src/model/schema.ts` defines the whole project with **zod**. The TypeScript types are
inferred from these schemas, and the same schemas validate files when they are opened,
so the types and the file format can never drift apart.

- Every item has an internal `id` and a human `code` (`L-1`, `H-2`, `SC-1`, `E-3`, `C-1`,
  `CA-1` / `FB-1`, `F-4`, `S-1`, `R-1`). Codes are never reused.
- Items refer to each other by id, e.g. `Hazard.lossIds`, `Finding.componentId`,
  `Recommendation.addressesIds`. These links are what the gap checks and traceability use.
- `reports`, `passages` and `evidence` are already in the schema for the report-check
  feature (layer 2), so it can be added without changing the file format.

## Changing data

Screens never edit the project directly. They call store actions (`add`, `update`,
`remove`), which call the pure functions in `model/operations.ts`. `removeItem` also
cleans up: deleting a component removes its arrows and findings, and every reference to
a deleted item is dropped.

## The diagram (step 2)

React Flow draws the control structure. The store stays the single source of truth:
nodes and edges are derived from the project on every render, and drag / connect /
delete events are written back to the store. Control actions and feedback use different
connection points on each box, so the two arrows between the same boxes never overlap.

## Gap checks

`rules/completeness.ts` returns a list of gaps, each with a step, a severity
(`missing` = red, `check` = orange) and the item it is about. Screens show them with an
icon and a word, never with colour alone.
