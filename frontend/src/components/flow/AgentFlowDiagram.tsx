import React, { useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  useNodesState,
  useEdgesState,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { DashboardKPIs } from '../../types';

interface FlowProps {
  conflicts?: any[];
  kpis?: DashboardKPIs | null;
}

export const AgentFlowDiagram: React.FC<FlowProps> = ({ conflicts = [], kpis = null }) => {
  const hasConflict = conflicts.length > 0;
  const txnLabel = kpis ? `Failed Txns (${kpis.total_transactions})` : 'Customer Transaction';
  const guardLabel = `AgentGuard Router\n(${conflicts.length} Conflicts Intercepted)`;
  const outLabel = kpis
    ? `ALLOW: ${kpis.actions_allowed} | REVIEW: ${kpis.actions_reviewed} | STOP: ${kpis.actions_stopped}`
    : 'ALLOW / REVIEW / STOP';
  
  const initialNodes = [
    {
      id: 'cust',
      data: { label: txnLabel },
      position: { x: 50, y: 150 },
      style: {
        background: 'rgba(59, 130, 246, 0.1)',
        color: '#60a5fa',
        border: '1px solid rgba(59, 130, 246, 0.3)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 150,
        textAlign: 'center' as const
      }
    },
    {
      id: 'agent1',
      data: { label: 'Subscription Agent' },
      position: { x: 280, y: 30 },
      style: {
        background: 'rgba(99, 102, 241, 0.1)',
        color: '#818cf8',
        border: '1px solid rgba(99, 102, 241, 0.3)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 150,
        textAlign: 'center' as const,
        boxShadow: hasConflict ? '0 0 15px rgba(239, 68, 68, 0.4)' : 'none'
      }
    },
    {
      id: 'agent2',
      data: { label: 'Payment Recovery' },
      position: { x: 280, y: 110 },
      style: {
        background: 'rgba(16, 185, 129, 0.1)',
        color: '#34d399',
        border: '1px solid rgba(16, 185, 129, 0.3)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 150,
        textAlign: 'center' as const,
        boxShadow: hasConflict ? '0 0 15px rgba(239, 68, 68, 0.4)' : 'none'
      }
    },
    {
      id: 'agent3',
      data: { label: 'Checkout Recovery' },
      position: { x: 280, y: 190 },
      style: {
        background: 'rgba(14, 165, 233, 0.1)',
        color: '#38bdf8',
        border: '1px solid rgba(14, 165, 233, 0.3)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 150,
        textAlign: 'center' as const
      }
    },
    {
      id: 'agent4',
      data: { label: 'Receivables Agent' },
      position: { x: 280, y: 270 },
      style: {
        background: 'rgba(139, 92, 246, 0.1)',
        color: '#a78bfa',
        border: '1px solid rgba(139, 92, 246, 0.3)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 150,
        textAlign: 'center' as const
      }
    },
    {
      id: 'guard',
      data: { label: guardLabel },
      position: { x: 520, y: 150 },
      style: {
        background: 'rgba(79, 70, 229, 0.2)',
        color: '#e0e7ff',
        border: '1px solid rgba(99, 102, 241, 0.5)',
        borderRadius: '10px',
        padding: '16px',
        fontSize: '13px',
        fontWeight: 'bold',
        width: 180,
        textAlign: 'center' as const,
        boxShadow: '0 0 20px rgba(99, 102, 241, 0.3)'
      }
    },
    {
      id: 'policy',
      data: { label: 'Policy Engine\n(Hard & Soft Rules)' },
      position: { x: 780, y: 150 },
      style: {
        background: 'rgba(245, 158, 11, 0.15)',
        color: '#fbbf24',
        border: '1px solid rgba(245, 158, 11, 0.4)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 160,
        textAlign: 'center' as const
      }
    },
    {
      id: 'out',
      data: { label: outLabel },
      position: { x: 1020, y: 150 },
      style: {
        background: 'rgba(16, 185, 129, 0.15)',
        color: '#34d399',
        border: '1px solid rgba(16, 185, 129, 0.4)',
        borderRadius: '8px',
        padding: '12px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 180,
        textAlign: 'center' as const
      }
    }
  ];

  const initialEdges = [
    { id: 'c-a1', source: 'cust', target: 'agent1', animated: true },
    { id: 'c-a2', source: 'cust', target: 'agent2', animated: true },
    { id: 'c-a3', source: 'cust', target: 'agent3', animated: true },
    { id: 'c-a4', source: 'cust', target: 'agent4', animated: true },

    {
      id: 'a1-g',
      source: 'agent1',
      target: 'guard',
      animated: true,
      style: { stroke: hasConflict ? '#ef4444' : '#6366f1' }
    },
    {
      id: 'a2-g',
      source: 'agent2',
      target: 'guard',
      animated: true,
      style: { stroke: hasConflict ? '#ef4444' : '#10b981' }
    },
    { id: 'a3-g', source: 'agent3', target: 'guard', animated: true, style: { stroke: '#0ea5e9' } },
    { id: 'a4-g', source: 'agent4', target: 'guard', animated: true, style: { stroke: '#8b5cf6' } },

    {
      id: 'g-p',
      source: 'guard',
      target: 'policy',
      animated: true,
      style: { stroke: '#6366f1' },
      markerEnd: { type: MarkerType.ArrowClosed }
    },
    {
      id: 'p-o',
      source: 'policy',
      target: 'out',
      animated: true,
      style: { stroke: '#f59e0b' },
      markerEnd: { type: MarkerType.ArrowClosed }
    }
  ];

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes((prev) =>
      prev.map((node) => {
        if (node.id === 'cust') return { ...node, data: { label: txnLabel } };
        if (node.id === 'guard') return { ...node, data: { label: guardLabel } };
        if (node.id === 'out') return { ...node, data: { label: outLabel } };
        return node;
      })
    );
  }, [txnLabel, guardLabel, outLabel, setNodes]);

  return (
    <div className="space-y-2.5">
      <div className="w-full h-64 sm:h-80 lg:h-96 border border-slate-900 rounded-xl overflow-hidden bg-slate-950/50">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          fitView
          fitViewOptions={{ padding: 0.16 }}
          minZoom={0.2}
          maxZoom={1.5}
        >
          <Background color="#1e293b" gap={16} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded-lg bg-slate-950/70 border border-slate-900 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-400">1. Input</span>
          <span className="font-mono font-semibold text-sky-400">{kpis ? `${kpis.total_transactions} Txns` : 'Stream'}</span>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-900 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-400">2. Router</span>
          <span className="font-mono font-semibold text-indigo-400">{conflicts.length} Conflicts</span>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-900 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-400">3. Guardrails</span>
          <span className="font-mono font-semibold text-amber-400">Hard &amp; Soft</span>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-900 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-slate-400">4. Verdict</span>
          <span className="font-mono font-semibold text-emerald-400">{kpis ? `${kpis.actions_allowed} Allowed` : 'Ready'}</span>
        </div>
      </div>
    </div>
  );
};
export default AgentFlowDiagram;
