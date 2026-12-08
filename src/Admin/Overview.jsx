// src/admin/Overview.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  Polygon,
  Polyline,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  AlertTriangle,
  Ban,
  BarChart3,
  ChevronRight,
  Clock,
  Crown,
  Package,
  RefreshCw,
  Ruler,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react-native';
import API from '@/api/axios';
import Pulse from '@/components/Pulse';

async function fetchJSON(path, params = {}) {
  const res = await API.get(`/api/v1/admin/analytics${path}`, { params });
  return res.data.data;
}

async function loadDashboardData() {
  const [
    overviewStats,
    revenueOverTime,
    revenueByCategory,
    sizeDemand,
    stockRisk,
    topCustomers,
  ] = await Promise.all([
    fetchJSON('/overview-stats'),
    fetchJSON('/revenue-over-time', { period: 'daily' }),
    fetchJSON('/revenue-by-category'),
    fetchJSON('/size-demand'),
    fetchJSON('/stock-out-risk'),
    fetchJSON('/orders-by-customer'),
  ]);
  return {
    stats: overviewStats,
    analytics: { revenueOverTime, revenueByCategory, sizeDemand, stockRisk, topCustomers },
  };
}

function generateDemoData() {
  const days = 14;
  const revenueOverTime = Array.from({ length: days }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1 - i));
    const revenue = Math.round(4000 + Math.sin(i / 2) * 1200 + Math.random() * 1500);
    return {
      period: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      revenue,
      orderCount: Math.round(revenue / 550),
    };
  });
  const revenueByCategory = [
    { category: 'socks', revenue: 182400, unitsSold: 2210 },
    { category: 'bags', revenue: 146200, unitsSold: 640 },
    { category: 'stationery', revenue: 68300, unitsSold: 1890 },
  ];
  const sizeDemand = [
    { product: 'Ankle Socks', category: 'socks', size: 'M', unitsSold: 640 },
    { product: 'Ankle Socks', category: 'socks', size: 'L', unitsSold: 510 },
    { product: 'Crew Socks', category: 'socks', size: 'S', unitsSold: 300 },
    { product: 'Tote Bag', category: 'bags', size: 'One Size', unitsSold: 210 },
    { product: 'Backpack', category: 'bags', size: 'One Size', unitsSold: 180 },
    { product: 'Notebook', category: 'stationery', size: 'A5', unitsSold: 720 },
    { product: 'Notebook', category: 'stationery', size: 'A4', unitsSold: 410 },
  ];
  const stockRisk = [
    { productId: '1', name: 'Ankle Socks', category: 'socks', size: 'M', currentStock: 6, unitsSoldInWindow: 42, daysUntilStockOut: 4 },
    { productId: '2', name: 'Tote Bag', category: 'bags', size: 'One Size', currentStock: 9, unitsSoldInWindow: 18, daysUntilStockOut: 12 },
    { productId: '3', name: 'A5 Notebook', category: 'stationery', size: 'A5', currentStock: 15, unitsSoldInWindow: 20, daysUntilStockOut: 20 },
    { productId: '4', name: 'Crew Socks', category: 'socks', size: 'S', currentStock: 3, unitsSoldInWindow: 0, daysUntilStockOut: null },
  ];
  const ago = n => new Date(Date.now() - n * 86400000).toISOString();
  const topCustomers = [
    { userId: '1', username: 'Ritika Sharma', orderCount: 14, totalSpent: 18400, lastOrderDate: ago(1) },
    { userId: '2', username: 'Aman Verma', orderCount: 11, totalSpent: 15200, lastOrderDate: ago(3) },
    { userId: '3', username: 'Priya Singh', orderCount: 9, totalSpent: 12100, lastOrderDate: ago(0) },
    { userId: '4', username: 'Rohit Das', orderCount: 8, totalSpent: 9800, lastOrderDate: ago(6) },
    { userId: '5', username: 'Sneha Kapoor', orderCount: 7, totalSpent: 8600, lastOrderDate: ago(2) },
  ];
  return {
    stats: {
      totalOrders: 860,
      totalProducts: 46,
      totalUsers: 512,
      totalRevenue: revenueOverTime.reduce((a, d) => a + d.revenue, 0),
      pendingOrders: 23,
      cancelledOrders: 11,
    },
    analytics: { revenueOverTime, revenueByCategory, sizeDemand, stockRisk, topCustomers },
  };
}

const formatINR = n =>
  n === undefined || n === null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`;

const relativeDate = dateStr => {
  if (!dateStr) return '—';
  const diffDays = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const CATEGORY_COLORS = {
  socks: '#6366F1',
  bag: '#F59E0B',
  bags: '#F59E0B',
  uniform: '#2563EB',
  stationery: '#14B8A6',
};
const categoryColor = cat => CATEGORY_COLORS[cat?.toLowerCase()] || '#94A3B8';

const ACCENT_HEX = {
  blue: { fg: '#2563EB', bg: 'rgba(37,99,235,0.14)' },
  purple: { fg: '#9333EA', bg: 'rgba(147,51,234,0.14)' },
  green: { fg: '#16A34A', bg: 'rgba(22,163,74,0.14)' },
  amber: { fg: '#D97706', bg: 'rgba(217,119,6,0.14)' },
  yellow: { fg: '#CA8A04', bg: 'rgba(202,138,4,0.14)' },
  red: { fg: '#DC2626', bg: 'rgba(220,38,38,0.14)' },
  indigo: { fg: '#4F46E5', bg: 'rgba(79,70,229,0.14)' },
  teal: { fg: '#0D9488', bg: 'rgba(13,148,136,0.14)' },
  gray: { fg: '#6B7280', bg: 'rgba(107,114,128,0.14)' },
};

const Sparkline = ({ values, stroke }) => {
  if (!values || values.length < 2) return null;
  const w = 72;
  const h = 26;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * w,
    h - 2 - ((v - min) / range) * (h - 4),
  ]);
  const line = pts.map(p => p.join(',')).join(' ');
  const id = `sp-${stroke.replace('#', '')}`;

  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <Stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Polygon points={`0,${h} ${line} ${w},${h}`} fill={`url(#${id})`} />
      <Polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

const Chip = ({ Icon, accent = 'gray', size = 'md' }) => {
  const pal = ACCENT_HEX[accent] || ACCENT_HEX.gray;
  const dim = size === 'lg' ? 42 : size === 'sm' ? 30 : 36;
  return (
    <View
      style={{
        width: dim,
        height: dim,
        borderRadius: size === 'lg' ? 14 : 10,
        backgroundColor: pal.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={size === 'sm' ? 14 : 16} color={pal.fg} />
    </View>
  );
};

const CardHeader = ({ Icon, accent, title, subtitle, right }) => (
  <View style={styles.cardHeader}>
    <View style={styles.cardHeaderLeft}>
      <Chip Icon={Icon} accent={accent} />
      <View style={styles.flex1}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.cardSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
    </View>
    {right}
  </View>
);

const CardEmptyState = ({ Icon = BarChart3, label = 'Nothing to show yet' }) => (
  <View style={styles.emptyBox}>
    <Chip Icon={Icon} accent="gray" size="lg" />
    <Text style={styles.emptyLabel}>{label}</Text>
  </View>
);

const StockAlertStrip = ({ stockRisk = [], onViewAll }) => {
  const critical = stockRisk.filter(
    s => s.daysUntilStockOut !== null && s.daysUntilStockOut <= 14,
  );
  if (critical.length === 0) return null;
  const preview = critical
    .slice(0, 2)
    .map(u => `${u.name} (${u.size})`)
    .join(', ');

  return (
    <Pressable onPress={onViewAll} style={styles.alertStrip}>
      <Chip Icon={AlertTriangle} accent="red" size="lg" />
      <View style={styles.flex1}>
        <Text style={styles.alertTitle}>
          {critical.length} item{critical.length > 1 ? 's' : ''} running low
        </Text>
        <Text style={styles.alertSub} numberOfLines={1}>
          {preview}
          {critical.length > 2 ? `, +${critical.length - 2} more` : ''}
        </Text>
      </View>
      <ChevronRight size={18} color="#F87171" />
    </Pressable>
  );
};

export const Overview = ({
  stats = {},
  revenueOverTime = [],
  stockRisk = [],
  onViewStockRisk,
}) => {
  const { width } = useWindowDimensions();
  const cardW = (width - 32 - 12) / 2;

  const orderTrend = revenueOverTime.map(d => d.orderCount);
  const revenueTrend = revenueOverTime.map(d => d.revenue);

  const cards = [
    {
      label: 'Total orders',
      value: stats.totalOrders,
      Icon: ShoppingBag,
      accent: 'blue',
      stroke: '#2563EB',
      trend: orderTrend,
    },
    {
      label: 'Revenue',
      value: formatINR(stats.totalRevenue),
      Icon: TrendingUp,
      accent: 'amber',
      stroke: '#D97706',
      trend: revenueTrend,
    },
    { label: 'Total products', value: stats.totalProducts, Icon: Package, accent: 'purple' },
    { label: 'Total users', value: stats.totalUsers, Icon: Users, accent: 'green' },
    { label: 'Pending orders', value: stats.pendingOrders, Icon: Clock, accent: 'yellow' },
    { label: 'Cancelled', value: stats.cancelledOrders, Icon: Ban, accent: 'red' },
  ];

  return (
    <View style={styles.sectionGap}>
      <StockAlertStrip stockRisk={stockRisk} onViewAll={onViewStockRisk} />
      <View style={styles.kpiGrid}>
        {cards.map(({ label, value, Icon, accent, stroke, trend }) => (
          <View key={label} style={[styles.kpiCard, { width: cardW }]}>
            <View style={styles.kpiTop}>
              <Chip Icon={Icon} accent={accent} size="lg" />
              {trend && trend.length > 1 && <Sparkline values={trend} stroke={stroke} />}
            </View>
            <View style={styles.kpiBottom}>
              <Text style={styles.kpiValue} numberOfLines={1}>
                {value ?? '—'}
              </Text>
              <Text style={styles.kpiLabel}>{label}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const RevenueTrendCard = ({ data = [] }) => {
  const { width } = useWindowDimensions();
  const chartW = Math.max(240, width - 68);
  const chartH = 160;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 22;

  const totalRevenue = data.reduce((a, d) => a + d.revenue, 0);
  const totalOrders = data.reduce((a, d) => a + d.orderCount, 0);
  const aov = totalOrders ? Math.round(totalRevenue / totalOrders) : 0;

  let growth = null;
  if (data.length >= 4) {
    const half = Math.floor(data.length / 2);
    const prior = data.slice(0, half).reduce((a, d) => a + d.revenue, 0);
    const recent = data.slice(half).reduce((a, d) => a + d.revenue, 0);
    growth = prior ? Math.round(((recent - prior) / prior) * 100) : null;
  }

  const maxRev = Math.max(...data.map(d => d.revenue), 1);
  const minRev = Math.min(...data.map(d => d.revenue), 0);
  const range = maxRev - minRev || 1;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
    const y = padT + innerH - ((d.revenue - minRev) / range) * innerH;
    return { x, y, period: d.period };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L${points[points.length - 1].x},${padT + innerH} L${points[0].x},${padT + innerH} Z`
      : '';

  return (
    <View style={styles.card}>
      <CardHeader
        Icon={TrendingUp}
        accent="blue"
        title="Revenue trend"
        subtitle={
          data.length ? `Paid orders over the last ${data.length} days` : 'Paid orders over time'
        }
      />

      <View style={styles.insetTriple}>
        <View style={styles.flex1}>
          <Text style={styles.insetLabel}>Revenue</Text>
          <Text style={styles.insetVal} numberOfLines={1}>
            {formatINR(totalRevenue)}
          </Text>
        </View>
        <View style={styles.flex1}>
          <Text style={styles.insetLabel}>Avg. order</Text>
          <Text style={styles.insetVal} numberOfLines={1}>
            {formatINR(aov)}
          </Text>
        </View>
        <View style={styles.flex1}>
          <Text style={styles.insetLabel}>Trend</Text>
          {growth !== null ? (
            <View style={styles.trendRow}>
              {growth >= 0 ? (
                <TrendingUp size={14} color="#16A34A" />
              ) : (
                <TrendingDown size={14} color="#EF4444" />
              )}
              <Text style={[styles.insetVal, { color: growth >= 0 ? '#16A34A' : '#EF4444' }]}>
                {Math.abs(growth)}%
              </Text>
            </View>
          ) : (
            <Text style={[styles.insetVal, { color: '#D1D5DB' }]}>—</Text>
          )}
        </View>
      </View>

      {data.length === 0 ? (
        <CardEmptyState Icon={TrendingUp} label="No revenue recorded for this period yet" />
      ) : (
        <Svg width={chartW} height={chartH}>
          <Defs>
            <LinearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
              <Stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Path d={areaPath} fill="url(#revFill)" />
          <Path
            d={linePath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {points.length > 0 && (
            <>
              <SvgText x={points[0].x} y={chartH - 4} fontSize="10" fill="#64748B">
                {points[0].period}
              </SvgText>
              <SvgText
                x={points[points.length - 1].x}
                y={chartH - 4}
                fontSize="10"
                fill="#64748B"
                textAnchor="end"
              >
                {points[points.length - 1].period}
              </SvgText>
            </>
          )}
        </Svg>
      )}
    </View>
  );
};

const CategoryRevenueCard = ({ data = [] }) => {
  const maxRev = Math.max(...data.map(d => d.revenue || 0), 1);

  return (
    <View style={styles.card}>
      <CardHeader
        Icon={Package}
        accent="indigo"
        title="Revenue by category"
        subtitle="Uniforms, bags, socks and stationery"
      />
      {data.length === 0 ? (
        <CardEmptyState
          Icon={Package}
          label="No category revenue yet — sales will appear here once orders come in"
        />
      ) : (
        <View style={styles.catList}>
          {data.map(d => {
            const pct = Math.max(6, Math.round(((d.revenue || 0) / maxRev) * 100));
            const color = categoryColor(d.category);
            return (
              <View key={d.category} style={styles.catRow}>
                <View style={styles.catRowTop}>
                  <View style={styles.catLeft}>
                    <View style={[styles.catDot, { backgroundColor: color }]} />
                    <Text style={styles.catName}>{d.category}</Text>
                  </View>
                  <Text style={styles.catMeta}>
                    {formatINR(d.revenue)} · {d.unitsSold} units
                  </Text>
                </View>
                <View style={styles.catBarTrack}>
                  <View style={[styles.catBarFill, { width: `${pct}%`, backgroundColor: color }]} />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const SizeDemandCard = ({ data = [] }) => {
  const { width } = useWindowDimensions();
  const categories = useMemo(() => ['all', ...new Set(data.map(d => d.category))], [data]);
  const [active, setActive] = useState('all');

  const filtered = active === 'all' ? data : data.filter(d => d.category === active);
  const bySize = useMemo(() => {
    const map = new Map();
    filtered.forEach(d => map.set(d.size, (map.get(d.size) || 0) + d.unitsSold));
    return [...map.entries()]
      .map(([size, unitsSold]) => ({ size, unitsSold }))
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 8);
  }, [filtered]);

  const chartW = Math.max(240, width - 68);
  const chartH = 150;
  const maxUnits = Math.max(...bySize.map(s => s.unitsSold), 1);
  const barSlot = bySize.length ? chartW / bySize.length : chartW;
  const barW = Math.min(28, barSlot * 0.55);
  const barColor = active === 'all' ? '#6366F1' : categoryColor(active);

  return (
    <View style={styles.card}>
      <CardHeader Icon={Ruler} accent="teal" title="Size-wise demand" subtitle="Units sold by size" />
      {data.length > 0 && (
        <View style={styles.pillRow}>
          {categories.map(c => (
            <Pressable
              key={c}
              onPress={() => setActive(c)}
              style={[styles.filterPill, active === c && styles.filterPillActive]}
            >
              <Text style={[styles.filterPillText, active === c && styles.filterPillTextActive]}>
                {c}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {data.length === 0 ? (
        <CardEmptyState
          Icon={Ruler}
          label="No size demand data yet — will populate once sizes start selling"
        />
      ) : bySize.length === 0 ? (
        <CardEmptyState Icon={Ruler} label={`No sales in "${active}" yet`} />
      ) : (
        <Svg width={chartW} height={chartH}>
          {bySize.map((d, i) => {
            const barH = Math.max(6, ((d.unitsSold || 0) / maxUnits) * (chartH - 42));
            const x = i * barSlot + (barSlot - barW) / 2;
            const y = chartH - 22 - barH;
            return (
              <React.Fragment key={d.size}>
                <SvgText
                  x={x + barW / 2}
                  y={y - 4}
                  fontSize="10"
                  fill="#475569"
                  textAnchor="middle"
                >
                  {d.unitsSold}
                </SvgText>
                <Rect x={x} y={y} width={barW} height={barH} rx={6} fill={barColor} />
                <SvgText
                  x={x + barW / 2}
                  y={chartH - 5}
                  fontSize="10"
                  fill="#64748B"
                  textAnchor="middle"
                >
                  {d.size}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      )}
    </View>
  );
};

const urgency = days => {
  if (days === null) return { label: 'No recent sales', bar: '#9CA3AF', bg: '#F3F4F6', text: '#6B7280' };
  if (days <= 7) return { label: `${days}d left`, bar: '#EF4444', bg: '#FEE2E2', text: '#DC2626' };
  if (days <= 14) return { label: `${days}d left`, bar: '#F97316', bg: '#FFEDD5', text: '#EA580C' };
  return { label: `${days}d left`, bar: '#EAB308', bg: '#FEF9C3', text: '#A16207' };
};

const StockRiskCard = ({ data = [] }) => (
  <View style={styles.card}>
    <CardHeader
      Icon={AlertTriangle}
      accent="red"
      title="Stock-out risk"
      subtitle="Low stock, ranked by how soon it runs out"
    />
    {data.length === 0 ? (
      <CardEmptyState
        Icon={AlertTriangle}
        label="Nothing at risk right now — stock levels look healthy"
      />
    ) : (
      <View style={styles.riskList}>
        {data.map(item => {
          const u = urgency(item.daysUntilStockOut);
          return (
            <View key={`${item.productId}_${item.size}`} style={styles.riskRow}>
              <View style={[styles.riskBar, { backgroundColor: u.bar }]} />
              <View style={styles.flex1}>
                <Text style={styles.riskName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.riskMeta}>
                  {item.category} · size {item.size} · {item.currentStock} left
                </Text>
              </View>
              <View style={[styles.riskBadge, { backgroundColor: u.bg }]}>
                <Text style={[styles.riskBadgeText, { color: u.text }]}>{u.label}</Text>
              </View>
            </View>
          );
        })}
      </View>
    )}
  </View>
);

const TopCustomersCard = ({ data = [] }) => (
  <View style={styles.card}>
    <CardHeader Icon={Crown} accent="amber" title="Top customers" subtitle="By order count" />
    {data.length === 0 ? (
      <CardEmptyState Icon={Crown} label="No repeat customers yet" />
    ) : (
      <View style={styles.custList}>
        {data.slice(0, 6).map((c, i) => (
          <View key={c.userId} style={[styles.custRow, i > 0 && styles.custBorder]}>
            <View style={[styles.avatarBadge, i === 0 && styles.avatarTop]}>
              <Text style={styles.avatarInitial}>
                {c.username?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={styles.flex1}>
              <Text style={styles.custName} numberOfLines={1}>
                {c.username || 'Guest'}
              </Text>
              <Text style={styles.custSub}>
                {relativeDate(c.lastOrderDate)} · {formatINR(c.totalSpent)}
              </Text>
            </View>
            <View style={styles.custRight}>
              <Text style={styles.custOrders}>{c.orderCount}</Text>
              <Text style={styles.custOrdersLabel}>orders</Text>
            </View>
          </View>
        ))}
      </View>
    )}
  </View>
);

export const Analytics = ({ analytics = {} }) => {
  const { width } = useWindowDimensions();
  const halfW = (width - 32 - 12) / 2;
  const {
    revenueOverTime = [],
    revenueByCategory = [],
    sizeDemand = [],
    stockRisk = [],
    topCustomers = [],
  } = analytics;

  const topCategory = revenueByCategory.length
    ? [...revenueByCategory].sort((a, b) => b.revenue - a.revenue)[0]
    : null;
  const itemsAtRisk = stockRisk.filter(
    s => s.daysUntilStockOut !== null && s.daysUntilStockOut <= 14,
  ).length;
  const topCustomer = topCustomers[0] || null;
  const totalUnits = revenueByCategory.reduce((a, d) => a + (d.unitsSold || 0), 0);

  const summary = [
    {
      key: 'cat',
      Icon: Package,
      accent: 'indigo',
      label: 'Top category',
      value: topCategory ? topCategory.category : '—',
      sub: topCategory ? formatINR(topCategory.revenue) : 'No sales yet',
      cap: true,
    },
    {
      key: 'risk',
      Icon: AlertTriangle,
      accent: itemsAtRisk > 0 ? 'red' : 'gray',
      label: 'Items at risk',
      value: itemsAtRisk,
      sub: itemsAtRisk > 0 ? 'Selling out within 14d' : 'Stock looks healthy',
    },
    {
      key: 'cust',
      Icon: Crown,
      accent: 'amber',
      label: 'Top customer',
      value: topCustomer ? topCustomer.username : '—',
      sub: topCustomer ? `${topCustomer.orderCount} orders` : 'No repeat buyers yet',
      cap: true,
    },
    {
      key: 'units',
      Icon: TrendingUp,
      accent: 'green',
      label: 'Units sold',
      value: totalUnits || '—',
      sub: 'Across all categories',
    },
  ];

  return (
    <View style={styles.sectionGap}>
      <Text style={styles.sectionLabel}>At a glance</Text>
      <View style={styles.kpiGrid}>
        {summary.map(({ key, Icon, accent, label, value, sub, cap }) => (
          <View key={key} style={[styles.summaryCard, { width: halfW }]}>
            <Chip Icon={Icon} accent={accent} size="sm" />
            <Text
              style={[styles.summaryVal, cap && styles.capitalize]}
              numberOfLines={1}
            >
              {value}
            </Text>
            <Text style={styles.summaryTitle}>{label}</Text>
            <Text style={styles.summarySub} numberOfLines={1}>
              {sub}
            </Text>
          </View>
        ))}
      </View>

      <RevenueTrendCard data={revenueOverTime} />
      <Text style={styles.sectionLabel}>Catalog performance</Text>
      <CategoryRevenueCard data={revenueByCategory} />
      <SizeDemandCard data={sizeDemand} />
      <Text style={styles.sectionLabel}>Fulfillment & customers</Text>
      <StockRiskCard data={stockRisk} />
      <TopCustomersCard data={topCustomers} />
    </View>
  );
};

export default function Dashboard() {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState({});
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [usingDemoData, setUsingDemoData] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { stats: s, analytics: a } = await loadDashboardData();
      setStats(s);
      setAnalytics(a);
      setUsingDemoData(false);
    } catch (err) {
      console.warn('Live analytics fetch failed, showing demo data:', err?.message);
      const { stats: s, analytics: a } = generateDemoData();
      setStats(s);
      setAnalytics(a);
      setUsingDemoData(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const urgentStock = (analytics?.stockRisk || []).some(
    s => s.daysUntilStockOut !== null && s.daysUntilStockOut <= 7,
  );
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <View style={styles.sectionGap}>
      <View style={styles.dbHeader}>
        <View style={styles.dbHeaderLeft}>
          <Chip Icon={BarChart3} accent="blue" size="lg" />
          <View style={styles.flex1}>
            <Text style={styles.dbTitle}>Dashboard</Text>
            <Text style={styles.dbDate} numberOfLines={1}>
              {today}
            </Text>
          </View>
        </View>
        <View style={styles.dbActions}>
          <Pressable onPress={load} style={styles.refreshBtn} accessibilityLabel="Refresh data">
            <RefreshCw size={15} color="#4B5563" />
          </Pressable>
          <View style={styles.segTrack}>
            {[
              { key: 'overview', label: 'Overview' },
              { key: 'analytics', label: 'Analytics' },
            ].map(t => (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[styles.segBtn, tab === t.key && styles.segBtnActive]}
              >
                <Text style={[styles.segText, tab === t.key && styles.segTextActive]}>
                  {t.label}
                </Text>
                {t.key === 'analytics' && urgentStock && <View style={styles.urgentDot} />}
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {usingDemoData && !loading && (
        <View style={styles.demoNotice}>
          <Text style={styles.demoNoticeText}>
            Showing demo data — couldn't reach the analytics API. Check your backend connection and refresh.
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.sectionGap}>
          <View style={styles.kpiGrid}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Pulse key={i} style={{ width: '48%', height: 116, borderRadius: 20 }} />
            ))}
          </View>
          <Pulse style={{ height: 220, borderRadius: 20 }} />
        </View>
      ) : tab === 'overview' ? (
        <Overview
          stats={stats}
          revenueOverTime={analytics.revenueOverTime}
          stockRisk={analytics.stockRisk}
          onViewStockRisk={() => setTab('analytics')}
        />
      ) : (
        <Analytics analytics={analytics} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  sectionGap: { gap: 12 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginTop: 4 },
  capitalize: { textTransform: 'capitalize' },

  dbHeader: {
    padding: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 12,
  },
  dbHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dbTitle: { fontSize: 18, fontWeight: '900', color: '#111827' },
  dbDate: { fontSize: 12, color: '#6B7280' },
  dbActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F6FC',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segTrack: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    padding: 3,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    borderRadius: 999,
  },
  segBtnActive: { backgroundColor: '#FFFFFF' },
  segText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  segTextActive: { color: '#1D4ED8' },
  urgentDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#EF4444' },

  demoNotice: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  demoNoticeText: { fontSize: 12, fontWeight: '500', color: '#92400E' },

  alertStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  alertSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    justifyContent: 'space-between',
    minHeight: 118,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 },
  kpiBottom: { marginTop: 12 },
  kpiValue: { fontSize: 22, fontWeight: '900', color: '#111827' },
  kpiLabel: { fontSize: 12, fontWeight: '500', color: '#6B7280', marginTop: 3 },

  summaryCard: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  summaryVal: { fontSize: 16, fontWeight: '900', color: '#111827', marginTop: 10 },
  summaryTitle: { fontSize: 12, fontWeight: '600', color: '#4B5563', marginTop: 2 },
  summarySub: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },

  card: {
    padding: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  cardSubtitle: { fontSize: 11, color: '#6B7280', marginTop: 1 },

  insetTriple: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    marginBottom: 14,
  },
  insetLabel: { fontSize: 11, color: '#6B7280' },
  insetVal: { fontSize: 15, fontWeight: '900', color: '#111827', marginTop: 2 },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, gap: 8 },
  emptyLabel: { fontSize: 12, color: '#9CA3AF', textAlign: 'center', maxWidth: 220 },

  catList: { gap: 12 },
  catRow: { gap: 5 },
  catRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  catLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catName: { fontSize: 13, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  catMeta: { fontSize: 12, fontWeight: '700', color: '#111827' },
  catBarTrack: { height: 8, borderRadius: 4, backgroundColor: '#EFF6FF', overflow: 'hidden' },
  catBarFill: { height: '100%', borderRadius: 4 },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  filterPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterPillText: { fontSize: 12, fontWeight: '600', color: '#4B5563', textTransform: 'capitalize' },
  filterPillTextActive: { color: '#FFFFFF' },

  riskList: { gap: 8 },
  riskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    paddingLeft: 14,
    borderRadius: 14,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    overflow: 'hidden',
  },
  riskBar: { position: 'absolute', left: 0, top: 6, bottom: 6, width: 4, borderRadius: 2 },
  riskName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  riskMeta: { fontSize: 11, color: '#6B7280', textTransform: 'capitalize', marginTop: 2 },
  riskBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  riskBadgeText: { fontSize: 11, fontWeight: '700' },

  custList: {},
  custRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  custBorder: { borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  avatarBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTop: { backgroundColor: '#D97706' },
  avatarInitial: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  custName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  custSub: { fontSize: 11, color: '#6B7280', marginTop: 1 },
  custRight: { alignItems: 'flex-end' },
  custOrders: { fontSize: 14, fontWeight: '900', color: '#111827' },
  custOrdersLabel: { fontSize: 10, color: '#9CA3AF' },
});
