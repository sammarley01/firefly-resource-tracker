import { v4 as uuidv4 } from 'uuid';

export const COLUMNS = [
  { key: 'initiative',     label: 'Initiative',       type: 'text',     minW: 240 },
  { key: 'owner',          label: 'Owner',             type: 'text',     minW: 110 },
  { key: 'decisionMaker',  label: 'Decision Maker',   type: 'text',     minW: 140 },
  { key: 'supportingTeam', label: 'Supporting Team',  type: 'text',     minW: 150 },
  { key: 'status',         label: 'Status',            type: 'status',   minW: 120 },
  { key: 'stance',         label: 'Stance',            type: 'stance',   minW: 130 },
  { key: 'potentialUpside',label: 'Potential Upside',  type: 'text',     minW: 130 },
  { key: 'targetDate',     label: 'Target Date',       type: 'date',     minW: 120 },
  { key: 'monthlyCost',    label: 'Monthly Cost',      type: 'currency', minW: 125 },
  { key: 'totalInvestment',label: 'Total Invested',    type: 'currency', minW: 130 },
];

export const STATUS_OPTIONS = [
  { value: 'green',  label: 'On Track',  color: '#22c55e' },
  { value: 'yellow', label: 'At Risk',   color: '#f59e0b' },
  { value: 'red',    label: 'Off Track', color: '#ef4444' },
];

export const STANCE_OPTIONS = [
  { value: 'double-down', label: 'Double Down', style: 'text-blue-700 bg-blue-50 border border-blue-200' },
  { value: 'no-pov',      label: 'No POV',      style: 'text-gray-500 bg-gray-100 border border-gray-200' },
  { value: 'kill',        label: 'Kill',         style: 'text-red-700 bg-red-50 border border-red-200' },
];

export const DEFAULT_ROW = {
  initiative: '',
  owner: '',
  decisionMaker: '',
  supportingTeam: '',
  status: 'green',
  stance: 'no-pov',
  potentialUpside: '',
  targetDate: '',
  monthlyCost: null,
  totalInvestment: null,
};

export const SAMPLE_DATA = [
  {
    id: uuidv4(),
    initiative: 'Close AIM by May 30th 2026',
    owner: 'Sam',
    decisionMaker: 'Sam',
    supportingTeam: 'Full team',
    status: 'green',
    stance: 'double-down',
    potentialUpside: '$500K ARR',
    targetDate: '2026-05-30',
    monthlyCost: null,
    totalInvestment: null,
  },
  {
    id: uuidv4(),
    initiative: 'SEO / AEO Agency',
    owner: 'Marketing',
    decisionMaker: 'Sam',
    supportingTeam: 'Marketing',
    status: 'yellow',
    stance: 'double-down',
    potentialUpside: 'Organic pipeline',
    targetDate: '2026-12-31',
    monthlyCost: 10000,
    totalInvestment: 80000,
  },
  {
    id: uuidv4(),
    initiative: 'Product-Led Growth Funnel',
    owner: 'Product',
    decisionMaker: 'Sam',
    supportingTeam: 'Eng, Design',
    status: 'yellow',
    stance: 'no-pov',
    potentialUpside: 'Self-serve expansion',
    targetDate: '2026-09-30',
    monthlyCost: null,
    totalInvestment: null,
  },
];
