import { STATUS_LABELS, TOURNAMENT_STATUS_LABELS } from "@/lib/format";

export function StatusBadge({ status }: { status: keyof typeof STATUS_LABELS }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{STATUS_LABELS[status]}</span>;
}

export function TournamentStatusBadge({ status }: { status: keyof typeof TOURNAMENT_STATUS_LABELS }) {
  return <span className={`badge badge-t-${status.toLowerCase()}`}>{TOURNAMENT_STATUS_LABELS[status]}</span>;
}
