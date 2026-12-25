import { API } from "../config/api";
import { api, download } from "../libs/ajax";
import { buildQuery } from "../hooks/useDataSource";

export type EvalPeriod = "MONTH" | "QUARTER" | "YEAR";

// Số liệu 1 người trong kỳ (api tính, công thức ở Share/evaluation.js)
export type EvalCounts = {
  total: number; // việc có hạn ban đầu trong kỳ
  completed: number; // đã xong (không tính việc bị trả lại)
  late_done: number;
  overdue: number; // chưa xong, đã quá hạn
  in_progress: number; // chưa xong, chưa tới hạn
  extended: number; // số việc có gia hạn
  extended_bad: number; // trong đó có gia hạn bất hợp lý
  late_or_missed: number; // xong trễ + quá hạn
  completion_rate: number | null;
};
export type EvalRow = EvalCounts & {
  stt: number;
  id: number;
  full_name: string;
  job_title: string | null;
  email: string;
  is_active: boolean;
};
export type EvalReport = {
  period: EvalPeriod;
  from: string;
  to: string;
  label: string;
  today: string;
  view_all: boolean; // false: chỉ thấy đánh giá của chính mình
  can_export: boolean; // kỳ đã kết thúc mới xuất Excel
  export_from: string; // ngày bắt đầu được xuất (yyyy-mm-dd)
  rows: EvalRow[];
  summary: EvalCounts;
};

export const evaluationApi = {
  report: (period: EvalPeriod, date: string) =>
    api<EvalReport>(`${API.EVALUATIONS.REPORT}${buildQuery({ period, date })}`),
  exportExcel: (period: EvalPeriod, date: string, fileName: string) =>
    download(
      `${API.EVALUATIONS.EXPORT}${buildQuery({ period, date })}`,
      fileName,
    ),
};
