"use client";

import React, { useEffect, useState, useRef } from "react";
import { 
  Users, 
  Gamepad2, 
  Trophy, 
  Calendar, 
  RefreshCw, 
  TrendingUp, 
  TrendingDown, 
  ChevronLeft,
  ArrowRight,
  Sparkles
} from "lucide-react";

interface OverviewData {
  totalUsers: number;
  newUsers: number;
  activeUsers: number;
  totalGames: number;
  completedGames: number;
  prevNewUsers: number;
  prevActiveUsers: number;
  prevTotalGames: number;
  prevCompletedGames: number;
  isComparisonAvailable: boolean;
}

interface DailyStat {
  date: string;
  newUsers: number;
  activeUsers: number;
  games: number;
}

interface UserComposition {
  newUsers: number;
  returningUsers: number;
}

interface GamePopularity {
  gameType: string;
  name: string;
  count: number;
}

interface GmailAccount {
  username: string;
  email: string | null;
}

interface AnalyticsPayload {
  overview: OverviewData;
  dailyStats: DailyStat[];
  userComposition: UserComposition;
  gamesByType: GamePopularity[];
  gmailAccounts: GmailAccount[];
}

export default function ThongKePage() {
  const [range, setRange] = useState<"today" | "7days" | "30days" | "custom">("7days");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gmailSearchQuery, setGmailSearchQuery] = useState("");

  // States for chart hovers
  const [hoveredLineIndex, setHoveredLineIndex] = useState<number | null>(null);
  const [lineFilter, setLineFilter] = useState<"all" | "new" | "active">("all");
  
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [hoveredPieIndex, setHoveredPieIndex] = useState<number | null>(null);

  // Tooltip touch toggles for mobile
  const lastTapRef = useRef<{ chart: string; index: number } | null>(null);

  const handleChartTap = (chartName: string, index: number) => {
    if (lastTapRef.current?.chart === chartName && lastTapRef.current?.index === index) {
      // Toggle off if tapping same element twice
      if (chartName === "line") setHoveredLineIndex(null);
      if (chartName === "bar") setHoveredBarIndex(null);
      if (chartName === "pie") setHoveredPieIndex(null);
      lastTapRef.current = null;
    } else {
      if (chartName === "line") setHoveredLineIndex(index);
      if (chartName === "bar") setHoveredBarIndex(index);
      if (chartName === "pie") setHoveredPieIndex(index);
      lastTapRef.current = { chart: chartName, index };
    }
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/api/analytics?range=${range}`;
      if (range === "custom") {
        if (!startDate || !endDate) {
          setError("Vui lòng chọn đầy đủ ngày bắt đầu và kết thúc.");
          setLoading(false);
          return;
        }
        url += `&startDate=${startDate}&endDate=${endDate}`;
      }
      
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("Không thể kết nối đến máy chủ.");
      }
      const json = await res.json();
      if (json.error) {
        throw new Error(json.error);
      }
      setData(json);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Không thể tải dữ liệu thống kê.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (range !== "custom") {
      fetchData();
    }
  }, [range]);

  const handleApplyCustomRange = () => {
    fetchData();
  };

  // Helper to calculate percentage change UI
  const renderComparison = (current: number, previous: number, label: string) => {
    if (!data?.overview.isComparisonAvailable) {
      return (
        <span className="text-[10px] text-gray-500 font-mono">
          Chưa có dữ liệu so sánh
        </span>
      );
    }
    if (previous === 0) {
      if (current === 0) {
        return (
          <span className="text-[10px] text-gray-400 font-mono flex items-center gap-0.5">
            0% so với {label}
          </span>
        );
      }
      return (
        <span className="text-[10px] text-[#ff9f0a] font-mono flex items-center gap-0.5">
          <TrendingUp className="w-3 h-3 inline" /> +100% so với {label}
        </span>
      );
    }

    const diff = current - previous;
    const percent = ((diff / previous) * 100).toFixed(1);
    const numericPercent = parseFloat(percent);

    if (numericPercent > 0) {
      return (
        <span className="text-[10px] text-[#ff9f0a] font-mono flex items-center gap-0.5 font-semibold">
          <TrendingUp className="w-3 h-3 inline" /> +{percent}% so với {label}
        </span>
      );
    } else if (numericPercent < 0) {
      return (
        <span className="text-[10px] text-red-400 font-mono flex items-center gap-0.5 font-semibold">
          <TrendingDown className="w-3 h-3 inline" /> {percent}% so với {label}
        </span>
      );
    } else {
      return (
        <span className="text-[10px] text-gray-400 font-mono flex items-center gap-0.5">
          0% so với {label}
        </span>
      );
    }
  };

  const getRangeLabel = () => {
    if (range === "today") return "hôm qua";
    if (range === "7days") return "7 ngày trước";
    if (range === "30days") return "30 ngày trước";
    return "kỳ trước";
  };

  // Render Skeleton UI
  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#141412] text-[#F3E5AB] p-4 md:p-8 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header Skeleton */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-6">
            <div className="space-y-2">
              <div className="h-8 w-48 bg-[#1C1C18] rounded animate-pulse"></div>
              <div className="h-4 w-64 bg-[#1C1C18] rounded animate-pulse"></div>
            </div>
            <div className="h-10 w-80 bg-[#1C1C18] rounded animate-pulse"></div>
          </div>
          
          {/* Grid Overview Skeletons */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="pixel-box p-4 h-28 bg-[#1C1C18] rounded-xl flex flex-col justify-between animate-pulse">
                <div className="h-4 w-20 bg-[#141412] rounded"></div>
                <div className="h-8 w-16 bg-[#141412] rounded"></div>
                <div className="h-3 w-28 bg-[#141412] rounded"></div>
              </div>
            ))}
          </div>

          {/* Charts Skeletons */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 pixel-box p-6 h-80 bg-[#1C1C18] rounded-xl animate-pulse"></div>
            <div className="pixel-box p-6 h-80 bg-[#1C1C18] rounded-xl animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  // Error State
  if (error && !data) {
    return (
      <div className="min-h-screen bg-[#141412] text-[#F3E5AB] flex flex-col items-center justify-center p-6 font-sans">
        <div className="pixel-box p-8 max-w-md w-full bg-[#1C1C18] border border-red-500/20 rounded-xl text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 mx-auto bg-red-500/10 rounded-full flex items-center justify-center text-red-500">
            ⚠️
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-white">Không thể tải dữ liệu</h3>
            <p className="text-sm text-gray-400">{error}</p>
          </div>
          <button 
            onClick={fetchData} 
            className="pixel-btn pixel-btn-yellow w-full flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Thử lại</span>
          </button>
        </div>
      </div>
    );
  }

  // Handle if data is successfully loaded but empty
  const overview = data?.overview || {
    totalUsers: 0,
    newUsers: 0,
    activeUsers: 0,
    totalGames: 0,
    completedGames: 0,
    prevNewUsers: 0,
    prevActiveUsers: 0,
    prevTotalGames: 0,
    prevCompletedGames: 0,
    isComparisonAvailable: false
  };

  const dailyStats = data?.dailyStats || [];
  const userComposition = data?.userComposition || { newUsers: 0, returningUsers: 0 };
  const gamesByType = data?.gamesByType || [];
  const gmailAccounts = data?.gmailAccounts || [];

  const filteredGmailAccounts = gmailAccounts.filter(
    (account) =>
      account.username.toLowerCase().includes(gmailSearchQuery.toLowerCase()) ||
      (account.email || "").toLowerCase().includes(gmailSearchQuery.toLowerCase())
  );

  // Line Chart Math configurations
  const svgWidth = 500;
  const svgHeight = 220;
  const chartPadding = { left: 40, right: 15, top: 15, bottom: 25 };
  const chartW = svgWidth - chartPadding.left - chartPadding.right;
  const chartH = svgHeight - chartPadding.top - chartPadding.bottom;

  // Find max Y for Line Chart
  const lineMax = Math.max(
    ...dailyStats.map(d => Math.max(d.activeUsers, d.newUsers)),
    10
  );

  // Bar Chart Math configurations
  const barMax = Math.max(...dailyStats.map(d => d.games), 10);

  // Pie Chart configurations
  const pieTotal = userComposition.newUsers + userComposition.returningUsers;
  const pieNewPct = pieTotal > 0 ? (userComposition.newUsers / pieTotal) * 100 : 0;
  const pieRetPct = pieTotal > 0 ? (userComposition.returningUsers / pieTotal) * 100 : 0;

  const pieRadius = 38;
  const pieCircumference = 2 * Math.PI * pieRadius;

  return (
    <div className="min-h-screen bg-[#141412] text-[#F3E5AB] p-4 md:p-8 font-sans selection:bg-[#ff9f0a] selection:text-black">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#D4AF37]/10 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <a href="/" className="text-[11px] font-semibold text-[#D4AF37] hover:text-[#ff9f0a] flex items-center gap-1 transition-colors uppercase tracking-wider">
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Về sảnh chính</span>
              </a>
            </div>
            <h1 className="text-xl md:text-2xl font-black uppercase tracking-wider text-white flex items-center gap-2">
              Vuiga<span className="text-[#ff9f0a]">.com</span> Analytics
              <Sparkles className="w-5 h-5 text-[#ff9f0a] animate-pulse" />
            </h1>
            <p className="text-xs text-gray-400">
              Thống kê hoạt động thực tế của nền tảng boardgame trực tuyến.
            </p>
          </div>

          {/* Time Filter Control */}
          <div className="flex flex-wrap items-center gap-2 bg-[#1C1C18] p-1.5 rounded-lg border border-[#D4AF37]/10">
            {(["today", "7days", "30days", "custom"] as const).map(t => (
              <button
                key={t}
                onClick={() => setRange(t)}
                className={`px-3 py-1.5 text-xs font-bold rounded transition-all cursor-pointer ${
                  range === t 
                    ? "bg-[#ff9f0a] text-black shadow-lg" 
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {t === "today" && "Hôm nay"}
                {t === "7days" && "7 ngày"}
                {t === "30days" && "30 ngày"}
                {t === "custom" && "Tùy chỉnh"}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Range Picker */}
        {range === "custom" && (
          <div className="pixel-box p-4 bg-[#1C1C18] border border-[#D4AF37]/20 rounded-xl flex flex-col sm:flex-row items-end gap-4 max-w-xl">
            <div className="w-full space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-400">Từ ngày</label>
              <input 
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="w-full pixel-input bg-[#141412] text-[#F3E5AB] border border-[#D4AF37]/15 rounded p-2 text-xs focus:border-[#ff9f0a] focus:outline-none"
              />
            </div>
            <div className="w-full space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-gray-400">Đến ngày</label>
              <input 
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="w-full pixel-input bg-[#141412] text-[#F3E5AB] border border-[#D4AF37]/15 rounded p-2 text-xs focus:border-[#ff9f0a] focus:outline-none"
              />
            </div>
            <button
              onClick={handleApplyCustomRange}
              className="pixel-btn pixel-btn-yellow whitespace-nowrap py-2 px-4 rounded text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>Áp dụng</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 1. Overview Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          
          {/* Card: Total Users */}
          <div className="pixel-box p-4 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl flex flex-col justify-between shadow relative overflow-hidden">
            <div className="flex justify-between items-start">
              <span className="text-[11px] uppercase font-black tracking-wider text-gray-400">Tổng Người Dùng</span>
              <Users className="w-4 h-4 text-[#D4AF37] opacity-60" />
            </div>
            <div className="my-2">
              <span className="text-xl md:text-2xl font-black text-white">{overview.totalUsers.toLocaleString()}</span>
              <span className="text-[10px] text-gray-500 block">Hiện tại ở hệ thống</span>
            </div>
            <div className="text-[10px] text-gray-400 font-mono">
              Tất cả thời gian
            </div>
            {/* Small yellow top border highlight */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#D4AF37]"></div>
          </div>

          {/* Card: New Users */}
          <div className="pixel-box p-4 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl flex flex-col justify-between shadow relative overflow-hidden">
            <div className="flex justify-between items-start">
              <span className="text-[11px] uppercase font-black tracking-wider text-gray-400">Người Dùng Mới</span>
              <Sparkles className="w-4 h-4 text-[#ff9f0a] opacity-60" />
            </div>
            <div className="my-2">
              <span className="text-xl md:text-2xl font-black text-white">{overview.newUsers.toLocaleString()}</span>
              <span className="text-[10px] text-gray-500 block">Đăng ký mới</span>
            </div>
            <div className="mt-1">
              {renderComparison(overview.newUsers, overview.prevNewUsers, getRangeLabel())}
            </div>
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#ff9f0a]"></div>
          </div>

          {/* Card: Active Users */}
          <div className="pixel-box p-4 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl flex flex-col justify-between shadow relative overflow-hidden">
            <div className="flex justify-between items-start">
              <span className="text-[11px] uppercase font-black tracking-wider text-gray-400">Người Hoạt Động</span>
              <Users className="w-4 h-4 text-[#ff9f0a] opacity-60" />
            </div>
            <div className="my-2">
              <span className="text-xl md:text-2xl font-black text-white">{overview.activeUsers.toLocaleString()}</span>
              <span className="text-[10px] text-gray-500 block">Người dùng tương tác</span>
            </div>
            <div className="mt-1">
              {renderComparison(overview.activeUsers, overview.prevActiveUsers, getRangeLabel())}
            </div>
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#ff9f0a]"></div>
          </div>

          {/* Card: Total Plays */}
          <div className="pixel-box p-4 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl flex flex-col justify-between shadow relative overflow-hidden">
            <div className="flex justify-between items-start">
              <span className="text-[11px] uppercase font-black tracking-wider text-gray-400">Tổng Lượt Chơi</span>
              <Gamepad2 className="w-4 h-4 text-[#D4AF37] opacity-60" />
            </div>
            <div className="my-2">
              <span className="text-xl md:text-2xl font-black text-white">{overview.totalGames.toLocaleString()}</span>
              <span className="text-[10px] text-gray-500 block">Lượt chơi được bắt đầu</span>
            </div>
            <div className="mt-1">
              {renderComparison(overview.totalGames, overview.prevTotalGames, getRangeLabel())}
            </div>
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#D4AF37]"></div>
          </div>

          {/* Card: Completed Games */}
          <div className="pixel-box p-4 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl flex flex-col justify-between shadow relative overflow-hidden col-span-2 lg:col-span-1">
            <div className="flex justify-between items-start">
              <span className="text-[11px] uppercase font-black tracking-wider text-gray-400">Trận Hoàn Thành</span>
              <Trophy className="w-4 h-4 text-[#ff9f0a] opacity-60" />
            </div>
            <div className="my-2">
              <span className="text-xl md:text-2xl font-black text-white">{overview.completedGames.toLocaleString()}</span>
              <span className="text-[10px] text-gray-500 block">Có kết quả thắng/thua/hòa</span>
            </div>
            <div className="mt-1">
              {renderComparison(overview.completedGames, overview.prevCompletedGames, getRangeLabel())}
            </div>
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#ff9f0a]"></div>
          </div>

        </div>

        {/* 2. Main Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Card: User Line Chart (New vs Active) */}
          <div className="lg:col-span-2 pixel-box p-4 md:p-6 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl shadow relative flex flex-col justify-between">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div>
                <h3 className="text-sm font-black uppercase text-white tracking-wide">
                  Biểu đồ lượng người dùng
                </h3>
                <p className="text-[10px] text-gray-400">Số lượng người hoạt động và người đăng ký mới theo thời gian</p>
              </div>

              {/* Chart Line Toggles */}
              <div className="flex items-center gap-1.5 bg-[#141412] p-1 rounded border border-white/5 text-[10px] font-bold">
                <button
                  onClick={() => setLineFilter("all")}
                  className={`px-2 py-1 rounded cursor-pointer transition-all ${
                    lineFilter === "all" ? "bg-[#ff9f0a]/20 text-[#ff9f0a]" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Tất cả
                </button>
                <button
                  onClick={() => setLineFilter("active")}
                  className={`px-2 py-1 rounded cursor-pointer transition-all ${
                    lineFilter === "active" ? "bg-[#ff9f0a]/20 text-[#ff9f0a]" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Hoạt động
                </button>
                <button
                  onClick={() => setLineFilter("new")}
                  className={`px-2 py-1 rounded cursor-pointer transition-all ${
                    lineFilter === "new" ? "bg-[#D4AF37]/20 text-[#D4AF37]" : "text-gray-400 hover:text-white"
                  }`}
                >
                  Mới
                </button>
              </div>
            </div>

            {dailyStats.length === 0 ? (
              <div className="h-48 flex items-center justify-center border border-dashed border-white/5 rounded text-xs text-gray-500 font-mono">
                Không có dữ liệu trong khoảng thời gian này
              </div>
            ) : (
              <div className="relative h-48 w-full">
                
                {/* SVG Chart */}
                <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full overflow-visible">
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                    const yVal = chartPadding.top + chartH * p;
                    return (
                      <line
                        key={idx}
                        x1={chartPadding.left}
                        y1={yVal}
                        x2={svgWidth - chartPadding.right}
                        y2={yVal}
                        stroke="rgba(214, 175, 55, 0.05)"
                        strokeDasharray="4 4"
                      />
                    );
                  })}

                  {/* Y-Axis Labels */}
                  {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                    const yVal = chartPadding.top + chartH * p;
                    const labelVal = Math.round(lineMax * (1 - p));
                    return (
                      <text
                        key={idx}
                        x={chartPadding.left - 8}
                        y={yVal + 3}
                        fill="rgba(243, 229, 171, 0.5)"
                        fontSize="8 font-mono"
                        textAnchor="end"
                      >
                        {labelVal}
                      </text>
                    );
                  })}

                  {/* X-Axis Labels (draw only some labels to avoid clutter) */}
                  {dailyStats.map((d, i) => {
                    const n = dailyStats.length;
                    const xVal = n > 1 
                      ? chartPadding.left + (i / (n - 1)) * chartW
                      : chartPadding.left + chartW / 2;

                    // Filter which labels to draw to prevent overlap
                    const interval = Math.max(1, Math.ceil(n / 8));
                    if (i % interval !== 0 && i !== n - 1) return null;

                    return (
                      <g key={i}>
                        <text
                          x={xVal}
                          y={svgHeight - 10}
                          fill="rgba(243, 229, 171, 0.5)"
                          fontSize="8"
                          textAnchor="middle"
                        >
                          {d.date}
                        </text>
                        <line
                          x1={xVal}
                          y1={chartPadding.top + chartH}
                          x2={xVal}
                          y2={chartPadding.top + chartH + 3}
                          stroke="rgba(214, 175, 55, 0.15)"
                        />
                      </g>
                    );
                  })}

                  {/* Line 1: Active Users */}
                  {(lineFilter === "all" || lineFilter === "active") && (
                    <path
                      d={dailyStats.map((d, i) => {
                        const n = dailyStats.length;
                        const x = n > 1 
                          ? chartPadding.left + (i / (n - 1)) * chartW
                          : chartPadding.left + chartW / 2;
                        const y = chartPadding.top + chartH - (d.activeUsers / lineMax) * chartH;
                        return `${i === 0 ? "M" : "L"}${x},${y}`;
                      }).join(" ")}
                      fill="none"
                      stroke="#ff9f0a"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Line 2: New Users */}
                  {(lineFilter === "all" || lineFilter === "new") && (
                    <path
                      d={dailyStats.map((d, i) => {
                        const n = dailyStats.length;
                        const x = n > 1 
                          ? chartPadding.left + (i / (n - 1)) * chartW
                          : chartPadding.left + chartW / 2;
                        const y = chartPadding.top + chartH - (d.newUsers / lineMax) * chartH;
                        return `${i === 0 ? "M" : "L"}${x},${y}`;
                      }).join(" ")}
                      fill="none"
                      stroke="#D4AF37"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Hover Indicator Vertical Line */}
                  {hoveredLineIndex !== null && dailyStats[hoveredLineIndex] && (() => {
                    const n = dailyStats.length;
                    const x = n > 1 
                      ? chartPadding.left + (hoveredLineIndex / (n - 1)) * chartW
                      : chartPadding.left + chartW / 2;
                    return (
                      <line
                        x1={x}
                        y1={chartPadding.top}
                        x2={x}
                        y2={chartPadding.top + chartH}
                        stroke="rgba(255, 159, 10, 0.25)"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    );
                  })()}

                  {/* Hover nodes highlight */}
                  {hoveredLineIndex !== null && dailyStats[hoveredLineIndex] && (() => {
                    const d = dailyStats[hoveredLineIndex];
                    const n = dailyStats.length;
                    const x = n > 1 
                      ? chartPadding.left + (hoveredLineIndex / (n - 1)) * chartW
                      : chartPadding.left + chartW / 2;

                    const yActive = chartPadding.top + chartH - (d.activeUsers / lineMax) * chartH;
                    const yNew = chartPadding.top + chartH - (d.newUsers / lineMax) * chartH;

                    return (
                      <g>
                        {(lineFilter === "all" || lineFilter === "active") && (
                          <circle cx={x} cy={yActive} r="4" fill="#ff9f0a" stroke="#1C1C18" strokeWidth="1.5" />
                        )}
                        {(lineFilter === "all" || lineFilter === "new") && (
                          <circle cx={x} cy={yNew} r="4" fill="#D4AF37" stroke="#1C1C18" strokeWidth="1.5" />
                        )}
                      </g>
                    );
                  })()}

                  {/* Invisible Vertical Overlay Bars for mouse detection */}
                  {dailyStats.map((_, i) => {
                    const n = dailyStats.length;
                    const sliceW = chartW / Math.max(1, n - 1);
                    const xStart = n > 1 
                      ? chartPadding.left + (i - 0.5) * sliceW 
                      : chartPadding.left;
                    const widthDetect = n > 1 ? sliceW : chartW;

                    return (
                      <rect
                        key={i}
                        x={xStart}
                        y={chartPadding.top}
                        width={widthDetect}
                        height={chartH}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredLineIndex(i)}
                        onMouseLeave={() => setHoveredLineIndex(null)}
                        onClick={() => handleChartTap("line", i)}
                      />
                    );
                  })}
                </svg>

                {/* Floating Tooltip Box */}
                {hoveredLineIndex !== null && dailyStats[hoveredLineIndex] && (() => {
                  const d = dailyStats[hoveredLineIndex];
                  const n = dailyStats.length;
                  const xPercent = n > 1 
                    ? ((chartPadding.left + (hoveredLineIndex / (n - 1)) * chartW) / svgWidth) * 100
                    : 50;

                  return (
                    <div 
                      className="absolute z-30 bg-[#141412]/95 border border-[#ff9f0a]/30 rounded p-2 text-[10px] text-[#F3E5AB] font-mono pointer-events-none shadow-xl min-w-[120px] transition-all"
                      style={{ 
                        left: `${xPercent}%`, 
                        top: "10%",
                        transform: xPercent > 70 ? "translateX(-110%)" : "translateX(10px)"
                      }}
                    >
                      <div className="font-bold border-b border-white/10 pb-1 mb-1 text-white">
                        {d.date}/{new Date().getFullYear()}
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Người hoạt động:</span>
                        <span className="font-bold text-[#ff9f0a]">{d.activeUsers}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Người dùng mới:</span>
                        <span className="font-bold text-[#D4AF37]">{d.newUsers}</span>
                      </div>
                    </div>
                  );
                })()}

              </div>
            )}
            
            {/* Chart Legend */}
            <div className="flex items-center gap-4 text-[10px] text-gray-400 font-bold border-t border-white/5 pt-3">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-[#ff9f0a]"></span>
                <span>Người dùng hoạt động</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-[#D4AF37]"></span>
                <span>Người dùng mới</span>
              </span>
            </div>

          </div>

          {/* Card: Pie Chart (New vs Returning Active Users) */}
          <div className="pixel-box p-4 md:p-6 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl shadow flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-black uppercase text-white tracking-wide">
                Cơ cấu người hoạt động
              </h3>
              <p className="text-[10px] text-gray-400">Tỷ lệ người dùng mới và quay lại trong kỳ</p>
            </div>

            {pieTotal === 0 ? (
              <div className="h-40 flex items-center justify-center border border-dashed border-white/5 rounded text-xs text-gray-500 font-mono">
                Không có dữ liệu
              </div>
            ) : (
              <div className="relative flex justify-center items-center h-40">
                {/* SVG Circular Donut Chart */}
                <svg width="120" height="120" viewBox="0 0 120 120" className="transform -rotate-90">
                  {/* Slice 1: New Users (Gold) */}
                  <circle
                    cx="60"
                    cy="60"
                    r={pieRadius}
                    fill="transparent"
                    stroke="#D4AF37"
                    strokeWidth="14"
                    strokeDasharray={`${(pieNewPct / 100) * pieCircumference} ${pieCircumference}`}
                    strokeDashoffset="0"
                    className={`cursor-pointer transition-all duration-150 ${
                      hoveredPieIndex === 0 ? "stroke-[16px] opacity-100" : "opacity-90 hover:opacity-100"
                    }`}
                    onMouseEnter={() => setHoveredPieIndex(0)}
                    onMouseLeave={() => setHoveredPieIndex(null)}
                    onClick={() => handleChartTap("pie", 0)}
                  />

                  {/* Slice 2: Returning Users (Orange) */}
                  {pieRetPct > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r={pieRadius}
                      fill="transparent"
                      stroke="#ff9f0a"
                      strokeWidth="14"
                      strokeDasharray={`${(pieRetPct / 100) * pieCircumference} ${pieCircumference}`}
                      strokeDashoffset={-((pieNewPct / 100) * pieCircumference)}
                      className={`cursor-pointer transition-all duration-150 ${
                        hoveredPieIndex === 1 ? "stroke-[16px] opacity-100" : "opacity-90 hover:opacity-100"
                      }`}
                      onMouseEnter={() => setHoveredPieIndex(1)}
                      onMouseLeave={() => setHoveredPieIndex(null)}
                      onClick={() => handleChartTap("pie", 1)}
                    />
                  )}
                </svg>

                {/* Text centered inside donut */}
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-base font-black text-white">{pieTotal}</span>
                  <span className="text-[7px] uppercase font-bold text-gray-500">Hoạt động</span>
                </div>

                {/* Absolute Tooltip for Pie Slice */}
                {hoveredPieIndex !== null && (() => {
                  const isNew = hoveredPieIndex === 0;
                  const label = isNew ? "Người dùng mới" : "Người dùng quay lại";
                  const count = isNew ? userComposition.newUsers : userComposition.returningUsers;
                  const pct = isNew ? pieNewPct : pieRetPct;
                  
                  return (
                    <div className="absolute z-30 bg-[#141412]/95 border border-[#ff9f0a]/30 rounded p-1.5 text-[9px] text-[#F3E5AB] font-mono pointer-events-none shadow-md text-center max-w-[120px]">
                      <div className="font-bold text-white mb-0.5">{label}</div>
                      <div>{count} người ({pct.toFixed(1)}%)</div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Legends */}
            <div className="flex flex-col gap-1.5 border-t border-white/5 pt-3">
              <div className="flex justify-between items-center text-[10px] font-mono">
                <span className="flex items-center gap-1.5 text-gray-400">
                  <span className="w-2 h-2 rounded bg-[#D4AF37]"></span>
                  <span>Người dùng mới</span>
                </span>
                <span className="text-white font-bold">{userComposition.newUsers} ({pieNewPct.toFixed(1)}%)</span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-mono">
                <span className="flex items-center gap-1.5 text-gray-400">
                  <span className="w-2 h-2 rounded bg-[#ff9f0a]"></span>
                  <span>Người dùng quay lại</span>
                </span>
                <span className="text-white font-bold">{userComposition.returningUsers} ({pieRetPct.toFixed(1)}%)</span>
              </div>
            </div>

          </div>

        </div>

        {/* 3. Bottom Row: Bar Chart & Game popularity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Bar Chart: Daily Match plays */}
          <div className="lg:col-span-2 pixel-box p-4 md:p-6 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl shadow relative flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-black uppercase text-white tracking-wide">
                Lượt chơi hàng ngày
              </h3>
              <p className="text-[10px] text-gray-400">Tổng số trận đấu (PVP) hoàn thành theo ngày</p>
            </div>

            {dailyStats.length === 0 ? (
              <div className="h-48 flex items-center justify-center border border-dashed border-white/5 rounded text-xs text-gray-500 font-mono">
                Không có dữ liệu trong khoảng thời gian này
              </div>
            ) : (
              <div className="relative h-48 w-full my-4">
                {/* SVG Bar Chart */}
                <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full overflow-visible">
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                    const yVal = chartPadding.top + chartH * p;
                    return (
                      <line
                        key={idx}
                        x1={chartPadding.left}
                        y1={yVal}
                        x2={svgWidth - chartPadding.right}
                        y2={yVal}
                        stroke="rgba(214, 175, 55, 0.05)"
                        strokeDasharray="4 4"
                      />
                    );
                  })}

                  {/* Y Axis Labels */}
                  {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                    const yVal = chartPadding.top + chartH * p;
                    const labelVal = Math.round(barMax * (1 - p));
                    return (
                      <text
                        key={idx}
                        x={chartPadding.left - 8}
                        y={yVal + 3}
                        fill="rgba(243, 229, 171, 0.5)"
                        fontSize="8 font-mono"
                        textAnchor="end"
                      >
                        {labelVal}
                      </text>
                    );
                  })}

                  {/* X-axis Labels */}
                  {dailyStats.map((d, i) => {
                    const n = dailyStats.length;
                    const xCenter = chartPadding.left + ((i + 0.5) / n) * chartW;

                    const interval = Math.max(1, Math.ceil(n / 8));
                    if (i % interval !== 0 && i !== n - 1) return null;

                    return (
                      <g key={i}>
                        <text
                          x={xCenter}
                          y={svgHeight - 10}
                          fill="rgba(243, 229, 171, 0.5)"
                          fontSize="8"
                          textAnchor="middle"
                        >
                          {d.date}
                        </text>
                        <line
                          x1={xCenter}
                          y1={chartPadding.top + chartH}
                          x2={xCenter}
                          y2={chartPadding.top + chartH + 3}
                          stroke="rgba(214, 175, 55, 0.15)"
                        />
                      </g>
                    );
                  })}

                  {/* Columns/Bars */}
                  {dailyStats.map((d, i) => {
                    const n = dailyStats.length;
                    const colW = chartW / n;
                    const barW = Math.max(4, Math.min(22, colW * 0.55));
                    
                    const x = chartPadding.left + (i * colW) + (colW - barW) / 2;
                    const barH = (d.games / barMax) * chartH;
                    const y = chartPadding.top + chartH - barH;

                    const isHovered = hoveredBarIndex === i;

                    return (
                      <rect
                        key={i}
                        x={x}
                        y={y}
                        width={barW}
                        height={Math.max(1, barH)}
                        fill={isHovered ? "#ff9f0a" : "#D4AF37"}
                        opacity={isHovered ? 1.0 : 0.8}
                        className="transition-all duration-100 cursor-pointer"
                        rx="1.5"
                        onMouseEnter={() => setHoveredBarIndex(i)}
                        onMouseLeave={() => setHoveredBarIndex(null)}
                        onClick={() => handleChartTap("bar", i)}
                      />
                    );
                  })}
                </svg>

                {/* Float Tooltip Box */}
                {hoveredBarIndex !== null && dailyStats[hoveredBarIndex] && (() => {
                  const d = dailyStats[hoveredBarIndex];
                  const n = dailyStats.length;
                  const colW = chartW / n;
                  const xPercent = ((chartPadding.left + (hoveredBarIndex * colW) + colW / 2) / svgWidth) * 100;

                  return (
                    <div 
                      className="absolute z-30 bg-[#141412]/95 border border-[#ff9f0a]/30 rounded p-2 text-[10px] text-[#F3E5AB] font-mono pointer-events-none shadow-xl min-w-[120px] transition-all"
                      style={{ 
                        left: `${xPercent}%`, 
                        top: "10%",
                        transform: xPercent > 70 ? "translateX(-110%)" : "translateX(10px)"
                      }}
                    >
                      <div className="font-bold border-b border-white/10 pb-1 mb-1 text-white">
                        {d.date}/{new Date().getFullYear()}
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Lượt chơi:</span>
                        <span className="font-bold text-[#ff9f0a]">{d.games} trận</span>
                      </div>
                    </div>
                  );
                })()}

              </div>
            )}

            <div className="border-t border-white/5 pt-3 text-[10px] text-gray-500 font-mono">
              * Dữ liệu lượt chơi cập nhật sau khi trận đấu chuyển trạng thái hoàn thành.
            </div>

          </div>

          {/* Game Popularity List */}
          <div className="pixel-box p-4 md:p-6 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl shadow flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-black uppercase text-white tracking-wide">
                Thống kê game phổ biến
              </h3>
              <p className="text-[10px] text-gray-400">Sắp xếp theo số lượt chơi nhiều nhất trong kỳ</p>
            </div>

            <div className="my-4 divide-y divide-white/5 flex-grow flex flex-col justify-center">
              {gamesByType.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500 font-mono">
                  Không có dữ liệu game
                </div>
              ) : (() => {
                const maxVal = Math.max(...gamesByType.map(g => g.count), 1);
                
                return gamesByType.map((g, idx) => {
                  const pctWidth = (g.count / maxVal) * 100;
                  return (
                    <div key={g.gameType} className="py-2.5 space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span className="text-[#F3E5AB] flex items-center gap-1.5">
                          <span className="text-[9px] text-[#ff9f0a] font-mono">0{idx + 1}</span>
                          <span>{g.name}</span>
                        </span>
                        <span className="font-mono text-white font-bold">
                          {g.count.toLocaleString()} <span className="text-[10px] text-gray-500 font-normal">lượt</span>
                        </span>
                      </div>
                      {/* Sub-bar line representing popularity */}
                      <div className="w-full h-1.5 bg-[#141412] rounded-full overflow-hidden border border-white/5">
                        <div 
                          className="h-full bg-gradient-to-r from-[#D4AF37] to-[#ff9f0a] transition-all duration-300"
                          style={{ width: `${pctWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="border-t border-white/5 pt-3 text-[10px] text-gray-500 font-mono text-center">
              Thống kê game thực tế
            </div>

          </div>

        </div>

        {/* 4. Row: Gmail Accounts List */}
        <div className="pixel-box p-4 md:p-6 bg-[#1C1C18] border border-[#D4AF37]/10 rounded-xl shadow space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/5 pb-4">
            <div>
              <h3 className="text-sm font-black uppercase text-white tracking-wide flex items-center gap-2">
                <Users className="w-4.5 h-4.5 text-[#ff9f0a]" /> Danh sách tài khoản đăng ký Gmail
              </h3>
              <p className="text-[10px] text-gray-400">Danh sách tất cả người chơi liên kết tài khoản bằng thư điện tử Google Gmail</p>
            </div>
            <div className="bg-[#141412] border border-[#D4AF37]/20 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-[10px] uppercase text-gray-400 font-bold tracking-wider">Tổng số lượng:</span>
              <span className="text-xs text-[#ff9f0a] font-mono font-black">{gmailAccounts.length} người</span>
            </div>
          </div>

          <div className="flex justify-end">
            <input
              type="text"
              placeholder="Tìm kiếm tên tài khoản hoặc Gmail..."
              className="w-full sm:max-w-xs bg-[#141412] border border-[#D4AF37]/15 rounded-lg px-3 py-2 text-xs text-[#F3E5AB] placeholder-gray-500 focus:outline-none focus:border-[#ff9f0a] transition-colors"
              value={gmailSearchQuery}
              onChange={(e) => setGmailSearchQuery(e.target.value)}
            />
          </div>

          <div className="overflow-x-auto border border-white/5 rounded-lg bg-[#141412]/50 max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#141412] text-gray-400 uppercase font-bold tracking-wider border-b border-white/5 sticky top-0 z-10">
                  <th className="py-3 px-4 w-16 text-center font-mono">STT</th>
                  <th className="py-3 px-4">Tên tài khoản</th>
                  <th className="py-3 px-4">Địa chỉ Gmail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-[11px] text-gray-300">
                {filteredGmailAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-gray-500 text-xs font-sans">
                      Không tìm thấy tài khoản Gmail nào khớp
                    </td>
                  </tr>
                ) : (
                  filteredGmailAccounts.map((account, idx) => (
                    <tr key={account.email || idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-2.5 px-4 text-center text-gray-500 font-semibold">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-sans text-xs text-white font-bold">{account.username}</td>
                      <td className="py-2.5 px-4 text-[#ff9f0a]">{account.email}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
