import { Heart } from "lucide-react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMySavedPlanIds, toggleSavedPlan } from "@/lib/saved-plans.functions";

export const savedPlanIdsQuery = queryOptions({ queryKey: ["saved-plan-ids"], queryFn: () => getMySavedPlanIds() });

export function SaveHeart({ planId, destination, outlineClass = "text-primary" }: { planId: string; destination: string; outlineClass?: string }) {
  const qc = useQueryClient();
  const { data: ids = [] } = useQuery(savedPlanIdsQuery);
  const saved = ids.includes(planId);
  const toggle = useServerFn(toggleSavedPlan);
  const m = useMutation({
    mutationFn: (save: boolean) => toggle({ data: { planId, save } }),
    onMutate: (save) => qc.setQueryData<string[]>(["saved-plan-ids"], (prev = []) => save ? [...new Set([...prev, planId])] : prev.filter((x) => x !== planId)),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ["saved-plan-ids"] }), qc.invalidateQueries({ queryKey: ["my-plans"] })]),
  });
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${destination} from saved` : `Save ${destination}`}
      disabled={m.isPending}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); m.mutate(!saved); }}
      className="grid size-11 shrink-0 place-items-center rounded-full"
    >
      <Heart className={`size-7 ${saved ? "fill-highlight text-highlight" : outlineClass}`} aria-hidden="true" />
    </button>
  );
}
