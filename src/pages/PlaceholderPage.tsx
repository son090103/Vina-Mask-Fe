// Trang chưa làm (Đánh giá, Phê duyệt công việc)
export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <main className="px-3 py-6 md:px-8">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-muted">Trang đang được xây dựng.</p>
    </main>
  )
}
