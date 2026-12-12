/**
 * The CAST project data model.
 *
 * The zod schemas are the single source of truth: TypeScript types are inferred
 * from them, and the same schemas validate JSON files when a project is opened.
 *
 * Every item has an internal `id` (never shown) and a human `code` such as
 * "H-2" that engineers use to talk about it. Items refer to each other by id.
 */
import { z } from 'zod';

const id = z.string().min(1);

/**
 * Who wrote an item: a draft by Claude ("ai") or by our rules ("rules"). Missing means the
 * engineer wrote it. `checked` is set when the engineer has looked at a drafted item: they
 * ticked it, edited its words, or accepted it from the report check.
 */
export const OriginSchema = z.enum(['ai', 'rules']);
const draftMarks = { origin: OriginSchema.optional(), checked: z.boolean().optional() };

// ---- Step 1: basic information ---------------------------------------------

export const LossSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  text: z.string(),
});

export const HazardSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  text: z.string(),
  /** Losses this hazard can lead to. */
  lossIds: z.array(id),
});

export const ConstraintSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  text: z.string(),
  /** Hazards this safety constraint prevents. */
  hazardIds: z.array(id),
});

export const TimelineEventSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  time: z.string(),
  actor: z.string(),
  description: z.string(),
});

// ---- Step 2: safety control structure --------------------------------------

/** environment: outside the system and not controlled by it (weather, supply grid); it can only disturb. */
export const ComponentKindSchema = z.enum([
  'controller',
  'process',
  'human',
  'organization',
  'environment',
]);

export const ComponentSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  name: z.string(),
  kind: ComponentKindSchema,
  /** Position on the diagram canvas. */
  position: z.object({ x: z.number(), y: z.number() }),
});

/**
 * A control action goes down the hierarchy, feedback goes up. Coordination runs sideways
 * between peers (both ways); a disturbance is an external input into a process.
 */
export const LinkKindSchema = z.enum(['control', 'feedback', 'coordination', 'disturbance']);

/**
 * Did the arrow work at the time of the accident? CAST compares the control structure as
 * designed with how it actually worked: feedback that was late, wrong or never came.
 */
export const LinkStatusSchema = z.enum(['worked', 'inadequate', 'missing']);

export const ControlLinkSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  kind: LinkKindSchema,
  sourceId: id,
  targetId: id,
  label: z.string(),
  status: LinkStatusSchema.default('worked'),
  /** What was wrong with it at the time (when the status is not "worked"). */
  statusNote: z.string().default(''),
});

// ---- Step 3: component analysis --------------------------------------------

export const FindingCategorySchema = z.enum([
  'responsibility',
  'contribution',
  'processModelFlaw',
  /** Only for controlled processes: equipment failures and missing physical barriers. */
  'physicalFailure',
  'context',
]);

/** CAST / STPA types of unsafe control action, for contribution findings of controllers. */
export const UcaTypeSchema = z.enum([
  'notProvided',
  'providedUnsafe',
  'wrongTiming',
  'wrongDuration',
]);

export const FindingSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  componentId: id,
  category: FindingCategorySchema,
  text: z.string(),
  hazardIds: z.array(id),
  /** Process model flaws: what the controller believed, and what was actually true. */
  believed: z.string().default(''),
  actually: z.string().default(''),
  /** The control action / feedback arrows and timeline events this finding is about. */
  linkIds: z.array(id).default([]),
  eventIds: z.array(id).default([]),
  /** CAST: the safety constraint(s) this finding shows were not enforced. */
  constraintIds: z.array(id).default([]),
  /** Contribution of a controller: which kind of unsafe control action it was. */
  ucaType: UcaTypeSchema.optional(),
});

/**
 * CAST: every event raises questions the analysis must answer
 * ("Why did the screen not show that the value was old?"). Answered by findings.
 */
export const QuestionSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  text: z.string(),
  eventIds: z.array(id).default([]),
  answeredByIds: z.array(id).default([]),
});

// ---- Step 4: systemic factors ----------------------------------------------

export const SystemicCategorySchema = z.enum([
  'communication',
  'safetyCulture',
  'changesOverTime',
  'economicPressure',
  'safetyManagement',
  'safetyInformation',
  'other',
]);

/**
 * CAST Handbook: an assumption the system relied on that turned out false, often slowly over
 * time ("the operator will always watch the road"). Logged with what showed it was false and
 * a leading indicator to watch in the future.
 */
export const AssumptionSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  /** What was assumed. */
  text: z.string(),
  /** What showed it was false. */
  evidence: z.string().default(''),
  /** What to watch, so a drift is seen next time. */
  indicator: z.string().default(''),
  /** The boxes that held the assumption, and the systemic flaws it belongs to. */
  componentIds: z.array(id).default([]),
  systemicFactorIds: z.array(id).default([]),
});

export const SystemicFactorSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  category: SystemicCategorySchema,
  text: z.string(),
  findingIds: z.array(id),
  /** Boxes and arrows of the control structure where this flaw shows. */
  involvedIds: z.array(id).default([]),
});

// ---- Step 5: improvement program -------------------------------------------

export const PrioritySchema = z.enum(['high', 'medium', 'low']);
export const RecommendationStatusSchema = z.enum(['open', 'inProgress', 'done']);
/** Hierarchy of controls, strongest first: removing the hazard beats training people. */
export const ControlLevelSchema = z.enum([
  'eliminate',
  'engineering',
  'administrative',
  'training',
]);

export const RecommendationSchema = z.object({
  id,
  code: z.string(),
  ...draftMarks,
  text: z.string(),
  /** Findings and systemic factors this recommendation fixes. */
  addressesIds: z.array(id),
  priority: PrioritySchema,
  owner: z.string(),
  /** Follow-up: CAST's continuous improvement program. */
  status: RecommendationStatusSchema.default('open'),
  dueDate: z.string().default(''),
  /** How strong the fix is (hierarchy of controls). */
  controlLevel: ControlLevelSchema.optional(),
  /** Could this change create new hazards? (unintended consequences) */
  sideEffects: z.string().default(''),
  /** How we will know the fix works (CAST: leading indicator to watch). */
  leadingIndicator: z.string().default(''),
  /** The safety constraint made from this recommendation in step 1 ("apply to design"). */
  constraintId: id.optional(),
});

/** A review note on any item, kept in the file so the team can discuss without a server. */
/**
 * The engineer's highlighter pen on a report sentence, like on paper: important, medium or
 * not important. Its own layer, independent of which CAST items use the sentence.
 */
export const HighlightLevelSchema = z.enum(['high', 'medium', 'low']);

/**
 * A colour on a report sentence. Without start/end it colours the whole sentence (the
 * sentence pen); with them, only those letters (the marker). start/end count letters and
 * digits only, so they survive the spacing differences between the PDF and the stored text.
 */
export const HighlightSchema = z.object({
  reportId: id,
  passageId: z.string(),
  level: HighlightLevelSchema,
  start: z.number().int().nonnegative().optional(),
  end: z.number().int().nonnegative().optional(),
  /** The marked words, as shown. */
  quote: z.string().optional(),
});

export const CommentSchema = z.object({
  id,
  itemId: id,
  author: z.string(),
  text: z.string(),
  resolved: z.boolean().default(false),
  createdAt: z.string(),
});

// ---- Report evidence (layer 2, used after 15 Dec) --------------------------

/** One numbered piece of an imported accident report, e.g. "3.2". */
export const PassageSchema = z.object({
  id: z.string(),
  text: z.string(),
  page: z.number().optional(),
});

export const ReportSchema = z.object({
  id,
  name: z.string(),
  passages: z.array(PassageSchema),
  /** Section number → heading, e.g. { "2": "Sequence of events" }. */
  sectionTitles: z.record(z.string(), z.string()).default({}),
  /**
   * The report was a PDF. The file itself is kept in the browser (IndexedDB); in a saved file
   * it is embedded as base64 so the PDF view works on other computers too.
   */
  pdf: z.object({ pages: z.number(), base64: z.string().optional() }).optional(),
});

/** Connects a CAST item to the report passage it is based on. */
export const EvidenceLinkSchema = z.object({
  id,
  itemId: id,
  reportId: id,
  passageId: z.string(),
  source: z.enum(['manual', 'ai']),
  status: z.enum(['accepted', 'suggested', 'dismissed']),
  note: z.string().optional(),
  /** The words the engineer selected in the sentence, when they selected only part of it. */
  quote: z.string().optional(),
  /** Set when "Not related" on the check page hid this link, so "Reopen" can bring it back. */
  dismissedBy: z.enum(['check']).optional(),
});

export const CollectionKeySchema = z.enum([
  'losses',
  'hazards',
  'constraints',
  'events',
  'components',
  'links',
  'findings',
  'systemicFactors',
  'recommendations',
  'questions',
  'assumptions',
]);

/**
 * Something the report check thinks is missing from the CAST analysis.
 * - "check" (orange): may matter, the engineer decides;
 * - "missing" (red): clearly needed, e.g. an actor in the report with no box.
 */
export const SuggestionSchema = z.object({
  id,
  reportId: id,
  passageId: z.string(),
  severity: z.enum(['check', 'missing']),
  title: z.string(),
  reasoning: z.string(),
  /** The CAST item that "Add to CAST" creates (fields without id and code). */
  proposal: z.object({
    key: CollectionKeySchema,
    fields: z.record(z.string(), z.unknown()),
    /** For a new box: an arrow between it and an existing box. */
    link: z
      .object({
        kind: LinkKindSchema,
        otherId: id,
        label: z.string(),
        newIsSource: z.boolean(),
      })
      .optional(),
  }),
  status: z.enum(['open', 'added', 'dismissed']),
  addedItemId: z.string().optional(),
  /** Who drafted it: Claude, or the offline rules (free). Missing for the scripted demo. */
  source: z.enum(['ai', 'rules']).optional(),
});

// ---- The whole project -----------------------------------------------------

export const ProjectSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  name: z.string(),
  updatedAt: z.string(),
  system: z.object({
    name: z.string(),
    description: z.string(),
    boundary: z.string(),
  }),
  losses: z.array(LossSchema),
  hazards: z.array(HazardSchema),
  constraints: z.array(ConstraintSchema),
  events: z.array(TimelineEventSchema),
  components: z.array(ComponentSchema),
  links: z.array(ControlLinkSchema),
  findings: z.array(FindingSchema),
  systemicFactors: z.array(SystemicFactorSchema),
  recommendations: z.array(RecommendationSchema),
  reports: z.array(ReportSchema),
  evidence: z.array(EvidenceLinkSchema),
  suggestions: z.array(SuggestionSchema).default([]),
  questions: z.array(QuestionSchema).default([]),
  comments: z.array(CommentSchema).default([]),
  highlights: z.array(HighlightSchema).default([]),
  assumptions: z.array(AssumptionSchema).default([]),
});

/** The schema of one item in each list, used to validate items (and fill in defaults) when added. */
export const ITEM_SCHEMA = {
  questions: QuestionSchema,
  losses: LossSchema,
  hazards: HazardSchema,
  constraints: ConstraintSchema,
  events: TimelineEventSchema,
  components: ComponentSchema,
  links: ControlLinkSchema,
  findings: FindingSchema,
  systemicFactors: SystemicFactorSchema,
  recommendations: RecommendationSchema,
  assumptions: AssumptionSchema,
} as const;

export type Loss = z.infer<typeof LossSchema>;
export type HighlightLevel = z.infer<typeof HighlightLevelSchema>;
export type Highlight = z.infer<typeof HighlightSchema>;
export type Hazard = z.infer<typeof HazardSchema>;
export type Constraint = z.infer<typeof ConstraintSchema>;
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;
export type ComponentKind = z.infer<typeof ComponentKindSchema>;
export type CastComponent = z.infer<typeof ComponentSchema>;
export type LinkKind = z.infer<typeof LinkKindSchema>;
export type ControlLink = z.infer<typeof ControlLinkSchema>;
export type LinkStatus = z.infer<typeof LinkStatusSchema>;
export type FindingCategory = z.infer<typeof FindingCategorySchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type UcaType = z.infer<typeof UcaTypeSchema>;
export type ControlLevel = z.infer<typeof ControlLevelSchema>;
export type Comment = z.infer<typeof CommentSchema>;
export type SystemicCategory = z.infer<typeof SystemicCategorySchema>;
export type SystemicFactor = z.infer<typeof SystemicFactorSchema>;
export type Assumption = z.infer<typeof AssumptionSchema>;
export type Priority = z.infer<typeof PrioritySchema>;
export type RecommendationStatus = z.infer<typeof RecommendationStatusSchema>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type Passage = z.infer<typeof PassageSchema>;
export type Report = z.infer<typeof ReportSchema>;
export type EvidenceLink = z.infer<typeof EvidenceLinkSchema>;
export type Suggestion = z.infer<typeof SuggestionSchema>;
export type Origin = z.infer<typeof OriginSchema>;
export type Project = z.infer<typeof ProjectSchema>;
/** A project as written by hand or read from a file: fields with defaults may be left out. */
export type ProjectInput = z.input<typeof ProjectSchema>;
export type SystemInfo = Project['system'];

/** The lists of CAST items that the editor can add, change and remove. */
export type CollectionKey = z.infer<typeof CollectionKeySchema>;

export type ItemOf<K extends CollectionKey> = Project[K][number];

/**
 * Fields the caller provides when creating an item (id and code are generated).
 * Fields with a default (e.g. a finding's `linkIds`) may be left out.
 */
export type NewItem<K extends CollectionKey> = Omit<
  z.input<(typeof ITEM_SCHEMA)[K]>,
  'id' | 'code'
>;
