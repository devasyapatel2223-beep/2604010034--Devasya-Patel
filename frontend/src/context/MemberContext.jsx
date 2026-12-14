import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

const KEY = "skillswap.member";
const MemberCtx = createContext(null);

export function MemberProvider({ children }) {
  const [members, setMembers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [version, setVersion] = useState(0);
  const [currentId, setCurrentIdState] = useState(() => localStorage.getItem(KEY) || "MB-AARAV");

  const refresh = useCallback(async () => {
    const { data } = await api.get("/members");
    setMembers(data);
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    refresh();
    api.get("/meta").then((r) => setMeta(r.data));
  }, [refresh]);

  const setCurrentId = (id) => {
    localStorage.setItem(KEY, id);
    setCurrentIdState(id);
  };

  const current = members.find((m) => m.id === currentId) || members[0] || null;
  return (
    <MemberCtx.Provider value={{ members, current, setCurrentId, refresh, version, meta }}>
      {children}
    </MemberCtx.Provider>
  );
}

export const useMember = () => useContext(MemberCtx);
