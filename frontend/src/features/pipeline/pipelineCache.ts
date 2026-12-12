import type { PipelineResponse, Stage } from '../../api/types';

export function moveInPipeline(
  response: PipelineResponse,
  candidateId: number,
  fromStage: Stage,
  toStage: Stage,
): PipelineResponse {
  const source = response.stages.find((stage) => stage.key === fromStage);
  const candidate = source?.candidates.find((item) => item.id === candidateId);
  if (!candidate) return response;
  return {
    stages: response.stages.map((stage) => {
      if (stage.key === fromStage) {
        return {
          ...stage,
          count: Math.max(0, stage.count - 1),
          candidates: stage.candidates.filter((item) => item.id !== candidateId),
        };
      }
      if (stage.key === toStage) {
        return {
          ...stage,
          count: stage.count + 1,
          candidates: [candidate, ...stage.candidates],
        };
      }
      return stage;
    }),
  };
}
