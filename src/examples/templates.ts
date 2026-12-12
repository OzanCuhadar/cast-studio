/**
 * Starter control structures for common kinds of accidents, so an analysis does not start
 * from an empty canvas. Each one has the usual controllers, control actions and feedback;
 * losses, hazards and findings are left for the investigator. Boxes are placed by
 * the same Arrange as in Step 2.
 */
import { layoutByHierarchy } from '../model/layout';
import { addItem, createEmptyProject } from '../model/operations';
import type { ComponentKind, LinkKind, Project } from '../model/schema';

export interface Template {
  id: string;
  title: string;
  description: string;
  boxes: { key: string; name: string; kind: ComponentKind }[];
  arrows: [LinkKind, string, string, string][];
}

export const TEMPLATES: Template[] = [
  {
    id: 'industrial',
    title: 'Industrial process',
    description: 'Plant with operators, an automatic controller, maintenance and a regulator.',
    boxes: [
      { key: 'reg', name: 'Regulator', kind: 'organization' },
      { key: 'mgmt', name: 'Plant management', kind: 'organization' },
      { key: 'maint', name: 'Maintenance team', kind: 'human' },
      { key: 'op', name: 'Control room operator', kind: 'human' },
      { key: 'plc', name: 'Process controller (PLC)', kind: 'controller' },
      { key: 'plant', name: 'Physical process', kind: 'process' },
    ],
    arrows: [
      ['control', 'reg', 'mgmt', 'Permits and inspections'],
      ['feedback', 'mgmt', 'reg', 'Incident reports'],
      ['control', 'mgmt', 'op', 'Procedures and staffing'],
      ['feedback', 'op', 'mgmt', 'Shift reports'],
      ['control', 'mgmt', 'maint', 'Maintenance plan'],
      ['feedback', 'maint', 'mgmt', 'Work orders done'],
      ['control', 'op', 'plc', 'Set points, start/stop'],
      ['feedback', 'plc', 'op', 'Readings and alarms'],
      ['control', 'plc', 'plant', 'Valve and pump commands'],
      ['feedback', 'plant', 'plc', 'Sensor values'],
      ['control', 'maint', 'plant', 'Repairs and tests'],
      ['feedback', 'plant', 'maint', 'Inspection results'],
      ['coordination', 'maint', 'plc', 'Lockout and bypass during work'],
    ],
  },
  {
    id: 'aviation',
    title: 'Aviation operations',
    description: 'Flight crew, autopilot, aircraft, air traffic control and the airline.',
    boxes: [
      { key: 'auth', name: 'Aviation authority', kind: 'organization' },
      { key: 'airline', name: 'Airline operations', kind: 'organization' },
      { key: 'atc', name: 'Air traffic control', kind: 'human' },
      { key: 'crew', name: 'Flight crew', kind: 'human' },
      { key: 'ap', name: 'Autopilot / flight management', kind: 'controller' },
      { key: 'ac', name: 'Aircraft', kind: 'process' },
      { key: 'wx', name: 'Weather', kind: 'environment' },
    ],
    arrows: [
      ['control', 'auth', 'airline', 'Certification and rules'],
      ['feedback', 'airline', 'auth', 'Safety reports'],
      ['control', 'airline', 'crew', 'Procedures, training, rosters'],
      ['feedback', 'crew', 'airline', 'Flight reports'],
      ['control', 'atc', 'crew', 'Clearances'],
      ['feedback', 'crew', 'atc', 'Read-backs and position'],
      ['coordination', 'airline', 'atc', 'Flight plans and slots'],
      ['control', 'crew', 'ap', 'Modes and targets'],
      ['feedback', 'ap', 'crew', 'Mode display'],
      ['control', 'ap', 'ac', 'Control surface commands'],
      ['feedback', 'ac', 'ap', 'Air data'],
      ['control', 'crew', 'ac', 'Manual flying'],
      ['disturbance', 'wx', 'ac', 'Wind and icing'],
    ],
  },
  {
    id: 'software',
    title: 'Software incident',
    description: 'A service outage with on-call engineers, a deploy pipeline and monitoring.',
    boxes: [
      { key: 'pm', name: 'Product management', kind: 'organization' },
      { key: 'eng', name: 'On-call engineer', kind: 'human' },
      { key: 'ci', name: 'Deploy pipeline', kind: 'controller' },
      { key: 'mon', name: 'Monitoring and alerting', kind: 'controller' },
      { key: 'svc', name: 'Production service', kind: 'process' },
      { key: 'load', name: 'User traffic', kind: 'environment' },
    ],
    arrows: [
      ['control', 'pm', 'eng', 'Priorities and deadlines'],
      ['feedback', 'eng', 'pm', 'Status updates'],
      ['control', 'eng', 'ci', 'Deploy / roll back'],
      ['feedback', 'ci', 'eng', 'Pipeline result'],
      ['control', 'ci', 'svc', 'New version'],
      ['feedback', 'svc', 'ci', 'Health checks'],
      ['feedback', 'svc', 'mon', 'Metrics and logs'],
      ['feedback', 'mon', 'eng', 'Alerts and dashboards'],
      ['control', 'eng', 'mon', 'Alert thresholds'],
      ['disturbance', 'load', 'svc', 'Traffic spike'],
    ],
  },
  {
    id: 'automated-vehicle',
    title: 'Automated vehicle',
    description:
      'Self-driving or driver-assist vehicle with a safety operator, the developer company and road authorities.',
    boxes: [
      { key: 'fed', name: 'Federal vehicle safety regulator', kind: 'organization' },
      { key: 'state', name: 'State road authority', kind: 'organization' },
      { key: 'dev', name: 'Developer company management', kind: 'organization' },
      { key: 'ops', name: 'Safety and operations management', kind: 'organization' },
      { key: 'op', name: 'Vehicle operator', kind: 'human' },
      { key: 'ads', name: 'Automated driving system', kind: 'controller' },
      { key: 'adas', name: 'Vehicle driver-assist (ADAS)', kind: 'controller' },
      { key: 'veh', name: 'Vehicle', kind: 'process' },
      { key: 'road', name: 'Road users and environment', kind: 'environment' },
    ],
    arrows: [
      ['control', 'fed', 'dev', 'Safety standards and testing guidance'],
      ['feedback', 'dev', 'fed', 'Safety self-assessments and crash reports'],
      ['control', 'state', 'dev', 'Testing permits and conditions'],
      ['feedback', 'dev', 'state', 'Testing notifications and incident reports'],
      ['coordination', 'fed', 'state', 'Policy coordination'],
      ['control', 'dev', 'ops', 'Safety policy, staffing and budget'],
      ['feedback', 'ops', 'dev', 'Safety metrics and incident reviews'],
      ['control', 'ops', 'op', 'Procedures, training and monitoring'],
      ['feedback', 'op', 'ops', 'Shift reports and event logs'],
      ['control', 'ops', 'ads', 'Software releases and operating limits'],
      ['feedback', 'ads', 'ops', 'Disengagement and performance data'],
      ['control', 'op', 'ads', 'Engage, disengage and take over'],
      ['feedback', 'ads', 'op', 'Mode display and takeover alerts'],
      ['control', 'ads', 'veh', 'Steering, throttle and braking'],
      ['feedback', 'veh', 'ads', 'Sensor data (lidar, radar, cameras)'],
      ['control', 'op', 'veh', 'Manual steering and braking'],
      ['feedback', 'veh', 'op', 'View of the road and vehicle motion'],
      ['control', 'adas', 'veh', 'Emergency braking and warnings'],
      ['feedback', 'veh', 'adas', 'Radar and camera data'],
      ['coordination', 'op', 'adas', 'Driver-assist on or off, collision warnings'],
      ['coordination', 'ads', 'adas', 'Which system has control'],
      ['disturbance', 'road', 'veh', 'Pedestrians, traffic, lighting and weather'],
    ],
  },
];

/** A new analysis with the template's control structure, arranged in levels. */
export function createFromTemplate(template: Template, name = template.title): Project {
  return addTemplate(createEmptyProject(name), template);
}

/**
 * Adds the template's boxes and arrows to an analysis (Step 2, empty diagram). The new boxes
 * are placed in levels; boxes already in the diagram keep their place.
 */
export function addTemplate(start: Project, template: Template): Project {
  let project = start;
  const ids: Record<string, string> = {};
  template.boxes.forEach((b, i) => {
    const r = addItem(project, 'components', {
      name: b.name,
      kind: b.kind,
      position: { x: i * 10, y: i * 10 },
    });
    project = r.project;
    ids[b.key] = r.item.id;
  });
  for (const [kind, from, to, label] of template.arrows) {
    project = addItem(project, 'links', {
      kind,
      sourceId: ids[from]!,
      targetId: ids[to]!,
      label,
    }).project;
  }
  const placed = new Set(start.components.map((c) => c.id));
  const positions = layoutByHierarchy(project.components, project.links);
  return {
    ...project,
    components: project.components.map((c) =>
      placed.has(c.id) ? c : { ...c, position: positions[c.id] ?? c.position },
    ),
  };
}
