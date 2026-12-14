import dayjs from "dayjs";

export const ROLL_NUMBER = "2601040034";
export const fmtDateTime = (iso) => dayjs(iso).format("ddd, D MMM · h:mm A");
export const fmtDay = (iso) => dayjs(iso).format("ddd D MMM");
export const fmtTime = (iso) => dayjs(iso).format("h:mm A");
export const fmtDate = (iso) => dayjs(iso).format("D MMM YYYY, h:mm A");
export const initials = (name = "") => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
export const toLocalInput = (d) => dayjs(d).format("YYYY-MM-DDTHH:mm");
export const hasStarted = (iso) => new Date(iso).getTime() <= Date.now();
export const previewRefund = (cost, startIso) =>
  new Date(startIso).getTime() - Date.now() >= 2 * 3600 * 1000 ? cost : Math.floor(cost / 2);
