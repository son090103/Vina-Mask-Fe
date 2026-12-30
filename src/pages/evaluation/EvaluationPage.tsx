import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ACL_ACTION } from "@share/constants";
import {
  EVAL_PERIOD,
  EVAL_PERIOD_OPTIONS,
  evalPeriodRange,
  evalStepPeriod,
  isIsoDate,
} from "@share/evaluation";
import { FIELDS_EVALUATION } from "@share/fields_evaluation";
import AclButton from "../../components/acl/AclButton";
import PeriodPicker from "../../components/search/PeriodPicker";
import { useLiveTasks } from "../../hooks/useSocketEvent";
import {
  evaluationApi,
  type EvalCounts,
  type EvalPeriod,
  type EvalReport,
  type EvalRow,
} from "../../api/evaluations";

// Cột của bảng = FIELDS_EVALUATION (cùng nguồn với file Excel xuất ra)
const COLUMNS = FIELDS_EVALUATION.filter((f) => f.inTable);
const NAME_COLUMNS = ["stt", "full_name", "job_title"]; // dòng tổng cộng gộp 3 cột này

const todayVN = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const fmtDate = (iso: string) => iso.split("-").reverse().join("/");
const fmtNum = (n: number | null) =>
  n === null ? "–" : n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

// 1 ô theo field (dùng cho dòng người và dòng tổng cộng)
function Cell({
  name,
  label,
  r,
}: {
  name: string;
  label: string;
  r: EvalCounts & Partial<EvalRow>;
}) {
  // Điện thoại: bảng thành thẻ, mỗi ô có nhãn (index.css .m-cards)
  const td = { "data-label": label };
  switch (name) {
    case "stt":
      return <td className="m-hide text-center text-muted">{r.stt}</td>;
    case "full_name":
      return (
        <td className="m-full">
          <span className="font-semibold">{r.full_name}</span>
          {r.is_active === false && (
            <span className="ml-2 bg-app px-1.5 py-0.5 text-xs text-muted">
              Đã khóa
            </span>
          )}
        </td>
      );
    case "job_title":
      return (
        <td {...td} className="text-muted">
          {r.job_title || "–"}
        </td>
      );
    case "late_or_missed":
      return (
        <td
          {...td}
          className={`text-center ${r.late_or_missed ? "text-danger" : ""}`}
        >
          {r.late_or_missed}
        </td>
      );
    case "extended":
      return (
        <td {...td} className="text-center">
          {r.extended}
          {r.extended_bad > 0 && (
            <span
              className="ml-1 text-xs text-danger"
              title="Số việc có gia hạn bất hợp lý (không được dời hạn khi tính điểm)"
            >
              ({r.extended_bad} bất hợp lý)
            </span>
          )}
        </td>
      );
    case "completion_rate":
      return (
        <td {...td} className="text-center">
          {r.completion_rate === null ? "–" : `${fmtNum(r.completion_rate)}%`}
        </td>
      );
    default:
      return (
        <td {...td} className="text-center">
          {String(r[name as keyof EvalCounts] ?? "")}
        </td>
      );
  }
}

export default function EvaluationPage() {
  const [params, setParams] = useSearchParams();
  const today = todayVN();
  const period = (
    Object.values(EVAL_PERIOD).includes(params.get("period") as EvalPeriod)
      ? params.get("period")
      : EVAL_PERIOD.MONTH
  ) as EvalPeriod;
  const date = isIsoDate(params.get("date")) ? params.get("date")! : today;
  const range = evalPeriodRange(period, date);
  const isCurrent = evalPeriodRange(period, today).from === range.from;

  // Giữ kỳ đang xem trên URL: tải lại trang / gửi link vẫn đúng kỳ
  const go = (nextPeriod: EvalPeriod, nextDate: string) =>
    setParams({ period: nextPeriod, date: nextDate }, { replace: true });

  const [reloadTick, setReloadTick] = useState(0);
  const key = `${period}|${range.from}|${reloadTick}`;
  const [result, setResult] = useState<{
    key: string;
    data?: EvalReport;
    error?: string;
  }>({ key: "" });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let cancelled = false;
    evaluationApi.report(period, range.from).then(
      (data) => !cancelled && setResult({ key, data }),
      (err: unknown) =>
        !cancelled &&
        setResult({
          key,
          error: err instanceof Error ? err.message : "Không tải được đánh giá",
        }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, period, range.from]);

  // Realtime: công việc thay đổi -> tính lại số liệu ngầm (giữ bảng đang hiện)
  const liveRef = useRef({ key, period, from: range.from });
  useEffect(() => {
    liveRef.current = { key, period, from: range.from };
  });
  useLiveTasks(() => {
    const { key: k, period: p, from } = liveRef.current;
    evaluationApi
      .report(p, from)
      .then(
        (data) =>
          liveRef.current.key === k &&
          setResult((prev) => (prev.key === k ? { key: k, data } : prev)),
      )
      .catch(() => {});
  }, 1000);

  const loading = result.key !== key;
  const data = loading ? undefined : result.data;

  const exportExcel = async () => {
    setExporting(true);
    setExportError("");
    try {
      await evaluationApi.exportExcel(
        period,
        range.from,
        `bao-cao-tien-do-${period.toLowerCase()}-${range.from.slice(0, 7)}.xlsx`,
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Xuất file thất bại");
    } finally {
      setExporting(false);
    }
  };

  const navBtn =
    "border border-line bg-white px-2.5 py-1.5 text-sm font-semibold hover:bg-app disabled:opacity-50";

  return (
    <>
      {/* Thanh công cụ */}
      <div className="sticky top-0 z-20 max-md:static flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white p-3 md:px-8 md:py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex overflow-hidden border border-line">
            {EVAL_PERIOD_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={period === o.value}
                onClick={() => go(o.value as EvalPeriod, range.from)}
                className={`px-3.5 py-1.5 text-sm font-semibold ${
                  period === o.value
                    ? "bg-brand-2 text-white"
                    : "bg-white text-muted"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Kỳ trước"
              className={navBtn}
              onClick={() => go(period, evalStepPeriod(period, range.from, -1))}
            >
              ‹
            </button>
            <PeriodPicker
              period={period}
              value={range.from}
              today={today}
              label={range.label}
              onSelect={(d) => go(period, d)}
            />
            <button
              type="button"
              aria-label="Kỳ sau"
              className={navBtn}
              onClick={() => go(period, evalStepPeriod(period, range.from, 1))}
            >
              ›
            </button>
            <button
              type="button"
              className={navBtn}
              disabled={isCurrent}
              onClick={() => go(period, today)}
            >
              Hiện tại
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {data && !data.can_export && (
            <span className="text-xs text-muted">
              Xuất Excel được từ {fmtDate(data.export_from)}
            </span>
          )}
          {/* Hết kỳ mới xuất (vd tháng 12 từ 01/01); trong kỳ chỉ xem số liệu tới hiện tại */}
          <AclButton
            action={ACL_ACTION.EXPORT}
            onClick={exportExcel}
            disabled={exporting || !data?.can_export || !data.rows.length}
            title={
              data && !data.can_export
                ? `${range.label} chưa kết thúc – xuất được từ ${fmtDate(data.export_from)}`
                : undefined
            }
            className={navBtn}
          >
            {exporting ? "Đang xuất…" : "⬇ Xuất Excel"}
          </AclButton>
        </div>
      </div>

      <main className="px-3 py-4 md:px-8 md:py-5">
        <div className="mb-4">
          <h1 className="text-xl font-semibold text-ink md:text-2xl">
            Đánh giá công việc – {range.label}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Các việc có hạn ban đầu từ {fmtDate(range.from)} đến{" "}
            {fmtDate(range.to)} ·{" "}
            {today > range.to ? (
              <span className="font-semibold text-brand-2">Kỳ đã kết thúc</span>
            ) : today < range.from ? (
              "Kỳ chưa bắt đầu"
            ) : (
              <span className="font-semibold text-warn">
                Số liệu tính đến hôm nay {fmtDate(today)} (kỳ chưa kết thúc)
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted italic">
            Gia hạn hợp lý được dời hạn; gia hạn bất hợp lý vẫn tính theo hạn
            trước đó. Việc bị trả lại tính là chưa hoàn thành.
          </p>
          {data && !data.view_all && (
            <p className="mt-3 border border-info/20 bg-info-soft px-3 py-2 text-sm text-info">
              Bạn đang xem đánh giá của chính mình.
            </p>
          )}
          {exportError && (
            <p className="mt-3 text-sm font-semibold text-danger">
              {exportError}
            </p>
          )}
        </div>

        <div className="overflow-x-auto border border-line bg-white">
          <table className="m-cards m-cols-3 w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="[&>th]:border-b-2 [&>th]:border-line [&>th]:bg-[#f7f9f8] [&>th]:px-2.5 [&>th]:py-[11px] [&>th]:text-center [&>th]:font-semibold [&>th]:text-[#3f4a44]">
                {COLUMNS.map((f) => (
                  <th
                    key={f.name}
                    className={
                      f.name === "stt"
                        ? "w-[52px]"
                        : f.type === "text"
                          ? "!text-left"
                          : ""
                    }
                  >
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&_td]:border-b [&_td]:border-line [&_td]:px-2.5 [&_td]:py-2.5">
              {data?.rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#f7faf8]">
                  {COLUMNS.map((f) => (
                    <Cell key={f.name} name={f.name} label={f.label} r={r} />
                  ))}
                </tr>
              ))}

              {data && data.rows.length === 0 && (
                <tr>
                  <td
                    colSpan={COLUMNS.length}
                    className="py-10 text-center text-muted"
                  >
                    Không có ai để đánh giá trong kỳ này
                  </td>
                </tr>
              )}
              {(loading || result.error) && (
                <tr>
                  <td
                    colSpan={COLUMNS.length}
                    className="py-10 text-center text-muted"
                  >
                    {loading ? (
                      "Đang tải…"
                    ) : (
                      <span className="text-danger">
                        {result.error}{" "}
                        <button
                          type="button"
                          onClick={() => setReloadTick((t) => t + 1)}
                          className="font-semibold underline"
                        >
                          Thử lại
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
            {data && data.view_all && data.rows.length > 1 && (
              <tfoot>
                <tr className="bg-brand-soft font-semibold [&_td]:border-t-2 [&_td]:border-brand-2/30 [&_td]:px-2.5 [&_td]:py-2.5">
                  <td
                    colSpan={
                      COLUMNS.filter((f) => NAME_COLUMNS.includes(f.name))
                        .length
                    }
                    className="text-center"
                  >
                    Tổng cộng
                  </td>
                  {COLUMNS.filter((f) => !NAME_COLUMNS.includes(f.name)).map(
                    (f) => (
                      <Cell
                        key={f.name}
                        name={f.name}
                        label={f.label}
                        r={data.summary}
                      />
                    ),
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </main>
    </>
  );
}
