import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { useState } from 'react';

import type { PipelineCandidate, PipelineStage, Stage } from '../../api/types';
import { Tooltip } from '../../components/primitives/Tooltip';
import { noticeLabel } from '../../lib/formatters';

interface KanbanBoardProps {
  stages: PipelineStage[];
  onMove: (candidateId: number, fromStage: Stage, toStage: Stage) => void;
  readOnly?: boolean;
  onOpen?: (candidateId: number) => void;
}

interface ActiveCard extends PipelineCandidate {
  stage: Stage;
}

export function KanbanBoard({ stages, onMove, readOnly = false, onOpen }: KanbanBoardProps) {
  const [active, setActive] = useState<ActiveCard | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const cards: ActiveCard[] = stages.flatMap((stage) =>
    stage.candidates.map((candidate) => ({ ...candidate, stage: stage.key })),
  );

  function findCard(id: string | number) {
    return cards.find((card) => `candidate-${card.id}` === id) ?? null;
  }

  function handleDragStart(event: DragStartEvent) {
    setActive(findCard(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActive(null);
    const overId = event.over?.id;
    if (!overId || typeof overId !== 'string' || !overId.startsWith('stage-')) return;
    const card = findCard(event.active.id);
    const toStage = overId.replace('stage-', '') as Stage;
    if (card && card.stage !== toStage) {
      onMove(card.id, card.stage, toStage);
    }
  }

  const board = (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActive(null)}
    >
      <div className="kanban">
        {stages.map((stage) => (
          <KanbanColumn key={stage.key} stage={stage} readOnly={readOnly} onOpen={onOpen} />
        ))}
      </div>
      <DragOverlay>
        {active ? (
          <div className="kanban-card kanban-card--overlay">
            <p className="small strong">{active.full_name}</p>
            <p className="tiny faint">{active.job_title}</p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );

  if (readOnly) {
    return (
      <Tooltip text="Viewers can look but cannot move candidates.">{board}</Tooltip>
    );
  }
  return board;
}

function KanbanColumn({
  stage,
  readOnly,
  onOpen,
}: {
  stage: PipelineStage;
  readOnly: boolean;
  onOpen?: (candidateId: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `stage-${stage.key}`, disabled: readOnly });
  return (
    <div
      ref={setNodeRef}
      className="kanban-column"
      style={{ outline: isOver ? '2px solid var(--accent)' : 'none' }}
      aria-label={`${stage.label} column, ${stage.count} candidates`}
    >
      <div className="kanban-column__header">
        <span style={{ color: `var(--stage-${stage.key})` }}>{stage.label}</span>
        <span className="faint">{stage.count}</span>
      </div>
      {stage.candidates.length === 0 ? <p className="kanban-empty">No candidates</p> : null}
      {stage.candidates.map((candidate) => (
        <KanbanCard
          key={candidate.id}
          candidate={candidate}
          stage={stage.key}
          readOnly={readOnly}
          onOpen={onOpen}
        />
      ))}
      {stage.has_more ? (
        <p className="kanban-empty">
          Showing {stage.candidates.length} of {stage.count}
        </p>
      ) : null}
    </div>
  );
}

function KanbanCard({
  candidate,
  stage,
  readOnly,
  onOpen,
}: {
  candidate: PipelineCandidate;
  stage: Stage;
  readOnly: boolean;
  onOpen?: (candidateId: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `candidate-${candidate.id}`,
    disabled: readOnly,
    data: { candidate, stage },
  });

  return (
    <div
      ref={setNodeRef}
      className={`kanban-card ${isDragging ? 'kanban-card--dragging' : ''}`}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        touchAction: 'none',
      }}
      {...listeners}
      {...attributes}
      onClick={() => onOpen?.(candidate.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => event.key === 'Enter' && onOpen?.(candidate.id)}
    >
      <p className="small strong">{candidate.full_name}</p>
      <p className="tiny faint" style={{ marginTop: 2 }}>
        {candidate.job_title || 'No role'}
      </p>
      <div className="row" style={{ marginTop: 8, gap: 5 }}>
        {candidate.skills.slice(0, 3).map((skill) => (
          <span className="chip" key={skill}>
            {skill}
          </span>
        ))}
        <span className="chip">{noticeLabel(candidate.notice_period_days)}</span>
      </div>
    </div>
  );
}
