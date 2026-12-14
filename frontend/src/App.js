import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { Toaster } from "@/components/ui/sonner";
import { MemberProvider } from "@/context/MemberContext";
import { Sidebar, TopBar } from "@/components/Shell";
import Home from "@/pages/Home";
import Marketplace from "@/pages/Marketplace";
import Wallet from "@/pages/Wallet";
import Sessions from "@/pages/Sessions";
import MentorDesk from "@/pages/MentorDesk";
import ExamProgress from "@/pages/ExamProgress";
import NotFound from "@/pages/NotFound";

const Layout = () => {
  const location = useLocation();
  const isHome = location.pathname === "/";
  return (
    <div className="flex min-h-screen bg-[#0b0f19]">
      {!isHome && <Sidebar />}
      <div className="min-w-0 flex-1">
        <TopBar />
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<Home />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/wallet" element={<Wallet />} />
            <Route path="/sessions" element={<Sessions />} />
            <Route path="/mentor" element={<MentorDesk />} />
            <Route path="/exam" element={<ExamProgress />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <MemberProvider>
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
        <Toaster theme="dark" position="bottom-right" richColors closeButton />
      </MemberProvider>
    </MotionConfig>
  );
}
