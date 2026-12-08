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
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  AlertTriangle,
  AlertCircle,
  Ban,
  BarChart3,
  ChevronRight,
  Clock,
  Crown,
  Package,
  Ruler,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import API from '@/api/axios';
import Pulse from '@/components/Pulse';

async function fetchJSON(path, params = {}) {
  const res = await API.get(`/api/v1/admin/analytics${path}`, { params });
  return res.data.data;
}

async function loadAnalytics() {
  const [stats, revenueOverTime, revenueByCategory, sizeDemand, stockRisk, topCustomers] =
    await Promise.all([
      fetchJSON('/overview-stats'),
      fetchJSON('/revenue-over-time', { period: 'daily' }),
      fetchJSON('/revenue-by-category'),
      fetchJSON('/size-demand'),
      fetchJSON('/stock-out-risk'),
      fetchJSON('/orders-by-customer'),
    ]);
  return { stats, revenueOverTime, revenueByCategory, sizeDemand, stockRisk, topCustomers };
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

const Chip = ({ Icon, danger, size = 'md' }) => {
  const dim = size === 'lg' ? 48 : size === 'sm' ? 36 : 40;
  return (
    <View
      style={[
        styles.chip,
        { width: dim, height: dim },
        danger && styles.chipDanger,
      ]}
    >
      <Icon size={size === 'lg' ? 22 : 18} color={danger ? '#DC2626' : '#2563EB'} />
    </View>
  );
};

// Width inside a card: screen is capped at 560, minus side and card padding
const useChartWidth = () => {
  const { width } = useWindowDimensions();
  return Math.max(220, Math.min(width, 560) - 66);
};

const CardHeader = ({ Icon, title, subtitle, right }) => (
  <View style={styles.cardHeader}>
    <View style={styles.cardHeaderLeft}>
      <Chip Icon={Icon} />
      <View style={styles.flex1}>
        <Text style={styles.cardTitle} numberOfLines={1} accessibilityRole="header">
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
    <Icon size={28} color="#9CA3AF" />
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
    <Pressable
      onPress={onViewAll}
      accessibilityRole="button"
      style={({ pressed }) => [styles.alertStrip, pressed && styles.pressed]}
    >
      <Chip Icon={AlertTriangle} danger size="lg" />
      <View style={styles.flex1}>
        <Text style={styles.alertTitle}>
          {critical.length} item{critical.length > 1 ? 's' : ''} running low
        </Text>
        <Text style={styles.alertSub} numberOfLines={1}>
          {preview}
          {critical.length > 2 ? `, +${critical.length - 2} more` : ''}
        </Text>
      </View>
      <ChevronRight size={18} color="#DC2626" />
    </Pressable>
  );
};

const RevenueTrendCard = ({ data = [] }) => {
  const chartW = useChartWidth();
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
        title="Revenue trend"
        subtitle={
          data.length
            ? `Paid orders across ${data.length} active day${data.length === 1 ? '' : 's'}`
            : 'Paid orders over time'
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
              <SvgText
                x={points[0].x}
                y={chartH - 4}
                fontSize="10"
                fill="#64748B"
                textAnchor={points.length === 1 ? 'middle' : 'start'}
              >
                {points[0].period}
              </SvgText>
              {points.length > 1 && (
                <SvgText
                  x={points[points.length - 1].x}
                  y={chartH - 4}
                  fontSize="10"
                  fill="#64748B"
                  textAnchor="end"
                >
                  {points[points.length - 1].period}
                </SvgText>
              )}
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
            return (
              <View key={d.category} style={styles.catRow}>
                <View style={styles.catRowTop}>
                  <View style={styles.catLeft}>
                    <Text style={styles.catName}>{d.category}</Text>
                  </View>
                  <Text style={styles.catMeta}>
                    {formatINR(d.revenue)} · {d.unitsSold} units
                  </Text>
                </View>
                <View style={styles.catBarTrack}>
                  <View style={[styles.catBarFill, { width: `${pct}%` }]} />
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

  const chartW = useChartWidth();
  const chartH = 150;
  const maxUnits = Math.max(...bySize.map(s => s.unitsSold), 1);
  const barSlot = bySize.length ? chartW / bySize.length : chartW;
  const barW = Math.min(28, barSlot * 0.55);

  return (
    <View style={styles.card}>
      <CardHeader Icon={Ruler} title="Size-wise demand" subtitle="Units sold by size" />
      {data.length > 0 && (
        <View style={styles.pillRow}>
          {categories.map(c => (
            <Pressable
              key={c}
              onPress={() => setActive(c)}
              accessibilityRole="button"
              accessibilityState={{ selected: active === c }}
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
                <Rect x={x} y={y} width={barW} height={barH} rx={6} fill="#2563EB" />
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
  if (days === null) return { label: 'No recent sales', bg: '#F1F5F9', text: '#374151' };
  const label = `${days}d left`;
  if (days <= 7) return { label, bg: '#FEF2F2', text: '#B91C1C' };
  return { label, bg: '#FFFBEB', text: '#B45309' };
};

const StockRiskCard = ({ data = [] }) => (
  <View style={styles.card}>
    <CardHeader
      Icon={AlertTriangle}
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
    <CardHeader Icon={Crown} title="Top customers" subtitle="By order count" />
    {data.length === 0 ? (
      <CardEmptyState Icon={Crown} label="No repeat customers yet" />
    ) : (
      <View style={styles.custList}>
        {data.slice(0, 6).map((c, i) => (
          <View key={c.userId} style={[styles.custRow, i > 0 && styles.custBorder]}>
            <View style={[styles.avatarBadge, i === 0 && styles.avatarTop]}>
              <Text style={[styles.avatarInitial, i === 0 && styles.avatarInitialTop]}>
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

export default function Overview({ refreshKey = 0, onOpenProducts }) {
  const [analytics, setAnalytics] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setAnalytics(await loadAnalytics());
    } catch (err) {
      console.warn('Failed to fetch analytics', err?.message);
      setFailed(true);
    }
  }, []);

  // Reloads when the dashboard is refreshed
  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const errorBox = failed && (
    <View style={styles.errorBox} accessibilityRole="alert">
      <AlertCircle size={18} color="#DC2626" />
      <Text style={styles.errorText}>
        {analytics ? 'Could not update analytics.' : 'Could not load analytics.'}
      </Text>
      <Pressable onPress={load} hitSlop={14} accessibilityRole="button">
        <Text style={styles.errorText}>Retry</Text>
      </Pressable>
    </View>
  );

  if (!analytics) {
    return (
      errorBox || (
        <View style={styles.sectionGap}>
          <Pulse style={{ height: 220, borderRadius: 22 }} />
          <Pulse style={{ height: 160, borderRadius: 22 }} />
        </View>
      )
    );
  }

  const {
    revenueOverTime = [],
    revenueByCategory = [],
    sizeDemand = [],
    stockRisk = [],
    topCustomers = [],
    stats = {},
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
      label: 'Top category',
      value: topCategory ? topCategory.category : '—',
      sub: topCategory ? formatINR(topCategory.revenue) : 'No sales yet',
      cap: true,
    },
    {
      key: 'risk',
      Icon: AlertTriangle,
      danger: itemsAtRisk > 0,
      label: 'Items at risk',
      value: itemsAtRisk,
      sub: itemsAtRisk > 0 ? 'Selling out within 14d' : 'Stock looks healthy',
    },
    {
      key: 'cust',
      Icon: Crown,
      label: 'Top customer',
      value: topCustomer ? topCustomer.username : '—',
      sub: topCustomer ? `${topCustomer.orderCount} orders` : 'No repeat buyers yet',
      cap: true,
    },
    {
      key: 'units',
      Icon: TrendingUp,
      label: 'Units sold',
      value: totalUnits || '—',
      sub: 'Across all categories',
    },
    {
      key: 'cancelled',
      Icon: Ban,
      label: 'Cancelled orders',
      value: stats?.cancelledOrders ?? '—',
      sub: 'All time',
    },
  ];

  return (
    <View style={styles.sectionGap}>
      {errorBox}
      <StockAlertStrip stockRisk={stockRisk} onViewAll={onOpenProducts} />
      <View style={styles.kpiGrid}>
        {summary.map(({ key, Icon, danger, label, value, sub, cap }) => (
          <View key={key} style={styles.summaryCard}>
            <Chip Icon={Icon} danger={danger} size="sm" />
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
}

const styles = StyleSheet.create({
  chip: { borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  chipDanger: { backgroundColor: '#FEE2E2' },
  avatarInitialTop: { color: '#FFFFFF' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  errorText: { flexShrink: 1, marginRight: 'auto', fontSize: 13, fontWeight: '700', color: '#DC2626' },
  flex1: { flex: 1 },
  sectionGap: { gap: 12 },
  sectionLabel: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: '#111827', marginTop: 12 },
  capitalize: { textTransform: 'capitalize' },



  alertStrip: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22, backgroundColor: '#FEF2F2' },
  alertTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  alertSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },

  summaryCard: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', padding: 14, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  summaryVal: { fontSize: 17, fontWeight: '800', color: '#111827', marginTop: 8 },
  summaryTitle: { fontSize: 12, fontWeight: '600', color: '#374151', marginTop: 2 },
  summarySub: { fontSize: 11, color: '#6B7280', marginTop: 2 },

  card: { padding: 16, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  cardSubtitle: { fontSize: 11, color: '#6B7280', marginTop: 1 },

  insetTriple: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 16, backgroundColor: '#F8FAFC', marginBottom: 14 },
  insetLabel: { fontSize: 11, color: '#6B7280' },
  insetVal: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 2 },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, gap: 8 },
  emptyLabel: { fontSize: 13, color: '#6B7280', textAlign: 'center', maxWidth: 220 },

  catList: { gap: 12 },
  catRow: { gap: 5 },
  catRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  catName: { flexShrink: 1, fontSize: 13, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  catMeta: { fontSize: 12, fontWeight: '700', color: '#111827' },
  catBarTrack: { height: 8, borderRadius: 4, backgroundColor: '#EFF6FF', overflow: 'hidden' },
  catBarFill: { height: '100%', borderRadius: 4, backgroundColor: '#2563EB' },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  filterPill: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  filterPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterPillText: { fontSize: 12, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  filterPillTextActive: { color: '#FFFFFF' },

  riskList: { gap: 8 },
  riskRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: '#F8FAFC' },
  riskName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  riskMeta: { fontSize: 11, color: '#6B7280', textTransform: 'capitalize', marginTop: 2 },
  riskBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  riskBadgeText: { fontSize: 11, fontWeight: '700' },

  custList: {},
  custRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  custBorder: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  avatarBadge: { width: 40, height: 40, borderRadius: 999, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  avatarTop: { backgroundColor: '#2563EB' },
  avatarInitial: { fontSize: 14, fontWeight: '800', color: '#2563EB' },
  custName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  custSub: { fontSize: 11, color: '#6B7280', marginTop: 1 },
  custRight: { alignItems: 'flex-end' },
  custOrders: { fontSize: 14, fontWeight: '800', color: '#111827' },
  custOrdersLabel: { fontSize: 11, color: '#6B7280' },
});