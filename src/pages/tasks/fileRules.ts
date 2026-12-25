import { TASK_FILE_RULES } from "@share/fields_task";

const MAX_BYTES = TASK_FILE_RULES.MAX_SIZE_MB * 1024 * 1024;
export const ACCEPT = TASK_FILE_RULES.EXTENSIONS.map((e) => `.${e}`).join(",");
const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

// Kiểm tra giống api (Share/fields_task.js TASK_FILE_RULES), trả câu lỗi hoặc ""
export const checkFiles = (files: File[]) => {
  if (files.length > TASK_FILE_RULES.MAX_FILES)
    return `Tối đa ${TASK_FILE_RULES.MAX_FILES} tệp`;
  const badType = files.find(
    (f) => !TASK_FILE_RULES.EXTENSIONS.includes(extOf(f.name)),
  );
  if (badType) return `Không hỗ trợ loại tệp "${badType.name}"`;
  const tooBig = files.find((f) => f.size > MAX_BYTES);
  if (tooBig)
    return `"${tooBig.name}" vượt quá ${TASK_FILE_RULES.MAX_SIZE_MB}MB`;
  return "";
};
