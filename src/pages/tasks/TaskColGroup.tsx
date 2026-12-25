// Độ rộng cột dùng chung cho bảng chính và khung cuộn của từng người (để các cột thẳng hàng)
// hideCompleted: bỏ cột cuối "Ngày hoàn thành"
export default function TaskColGroup({
  hideCompleted = false,
}: {
  hideCompleted?: boolean;
}) {
  return (
    <colgroup>
      <col className="w-[52px]" />
      {/* Công việc: phần còn lại; bảng 6 cột (ẩn Ngày hoàn thành) thì nhường bớt cho các cột bên phải */}
      <col />
      <col className={hideCompleted ? "w-[150px]" : "w-[130px]"} />
      <col className={hideCompleted ? "w-[160px]" : "w-[140px]"} />
      <col className={hideCompleted ? "w-[190px]" : "w-[160px]"} />
      <col className={hideCompleted ? "w-[180px]" : "w-[170px]"} />
      {!hideCompleted && <col className="w-[150px]" />}
    </colgroup>
  );
}
