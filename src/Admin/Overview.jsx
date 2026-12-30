// src/Admin/Overview.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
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
  AlertCircle,
  AlertTriangle,
  Ban,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Crown,
  Layers,
  Package,
  PackageX,
  Ruler,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import API from '@/api/axios';
import Pulse from '@/components/Pulse';

export const CRITICAL_TOTAL_THRESHOLD = 5;
export const CRITICAL_SIZE_THRESHOLD = 2;
export const WATCH_TOTAL_THRESHOLD = 15;
export const WATCH_SIZE_THRESHOLD = 5;

export function classifyProductStock(product) {
  const sizes = (product?.sizes || []).map(s => ({
    size: s.size,
    stock: Math.max(0, Number(s.stock) || 0),
  }));
  const totalStock = sizes.reduce((sum, s) => sum + s.stock, 0);
  const minSizeStock = sizes.length > 0 ? Math.min(...sizes.map(s => s.stock)) : 0;

  let tier = 'healthy';
  if (
    sizes.length === 0 ||
    totalStock <= CRITICAL_TOTAL_THRESHOLD ||
    minSizeStock <= CRITICAL_SIZE_THRESHOLD
  ) {
    tier = 'critical';
  } else if (
    totalStock <= WATCH_TOTAL_THRESHOLD ||
    minSizeStock <= WATCH_SIZE_THRESHOLD
  ) {
    tier = 'watch';
  }

  return {
    product,
    sizes,
    totalStock,
    minSizeStock,
    tier,
  };
}

async function fetchJSON(path, params = {}) {
  const res = await API.get(`/api/v1/admin/analytics${path}`, { params });
  return res.data.data;
}

async function loadAnalytics() {
  const [
    statsRes,
    revTimeRes,
    revCatRes,
    sizeRes,
    custRes,
    productsRes,
  ] = await Promise.allSettled([
    fetchJSON('/overview-stats'),
    fetchJSON('/revenue-over-time', { period: 'daily' }),
    fetchJSON('/revenue-by-category'),
    fetchJSON('/size-demand'),
    fetchJSON('/orders-by-customer'),
    API.get('/api/v1/products', { params: { limit: 500 } }),
  ]);

  const anySucceeded = [
    statsRes,
    revTimeRes,
    revCatRes,
    sizeRes,
    custRes,
    productsRes,
  ].some(r => r.status === 'fulfilled');

  if (!anySucceeded) {
    throw new Error('All analytics requests failed');
  }

  const anyFailed = [
    statsRes,
    revTimeRes,
    revCatRes,
    sizeRes,
    custRes,
    productsRes,
  ].some(r => r.status === 'rejected');

  return {
    data: {
      stats: statsRes.status === 'fulfilled' ? statsRes.value || {} : {},
      revenueOverTime: revTimeRes.status === 'fulfilled' ? revTimeRes.value || [] : [],
      revenueByCategory: revCatRes.status === 'fulfilled' ? revCatRes.value || [] : [],
      sizeDemand: sizeRes.status === 'fulfilled' ? sizeRes.value || [] : [],
      topCustomers: custRes.status === 'fulfilled' ? custRes.value || [] : [],
      products:
        productsRes.status === 'fulfilled' ? productsRes.value?.data?.data || [] : [],
    },
    partialError: anyFailed,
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

const Chip = ({ Icon, tone = 'blue', size = 'sm' }) => {
  const dim = size === 'md' ? 38 : 32;
  const palette =
    tone === 'danger'
      ? { bg: '#FEE2E2', fg: '#DC2626' }
      : tone === 'amber'
        ? { bg: '#FEF3C7', fg: '#D97706' }
        : tone === 'green'
          ? { bg: '#DCFCE7', fg: '#15803D' }
          : { bg: '#EFF6FF', fg: '#2563EB' };

  return (
    <View style={[styles.chip, { width: dim, height: dim, backgroundColor: palette.bg }]}>
      <Icon size={size === 'md' ? 18 : 15} color={palette.fg} />
    </View>
  );
};

const useChartWidth = () => {
  const { width } = useWindowDimensions();
  return Math.max(220, Math.min(width, 560) - 62);
};

const CardHeader = ({ Icon, tone = 'blue', title, subtitle, right }) => (
  <View style={styles.cardHeader}>
    <View style={styles.cardHeaderLeft}>
      <Chip Icon={Icon} tone={tone} size="md" />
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
    <Icon size={24} color="#9CA3AF" />
    <Text style={styles.emptyLabel}>{label}</Text>
  </View>
);

const STOCK_TABS = [
  {
    key: 'critical',
    label: 'Critical',
    rule: `Out or ≤ ${CRITICAL_TOTAL_THRESHOLD} total (size ≤ ${CRITICAL_SIZE_THRESHOLD})`,
    Icon: PackageX,
    color: '#DC2626',
    softBg: '#FEF2F2',
    badgeBg: '#FEE2E2',
    empty: 'No critical products right now',
  },
  {
    key: 'watch',
    label: 'Low stock',
    rule: `${CRITICAL_TOTAL_THRESHOLD + 1}–${WATCH_TOTAL_THRESHOLD} total (size ≤ ${WATCH_SIZE_THRESHOLD})`,
    Icon: AlertTriangle,
    color: '#D97706',
    softBg: '#FFFBEB',
    badgeBg: '#FEF3C7',
    empty: 'No low-stock items to watch',
  },
  {
    key: 'healthy',
    label: 'Healthy',
    rule: `> ${WATCH_TOTAL_THRESHOLD} total & all sizes > ${WATCH_SIZE_THRESHOLD}`,
    Icon: CheckCircle2,
    color: '#15803D',
    softBg: '#F0FDF4',
    badgeBg: '#DCFCE7',
    empty: 'No healthy-stock products yet',
  },
];

const ProductStockCard = ({ products = [], onOpenProducts }) => {
  const [chartOpen, setChartOpen] = useState(true);
  const [openTabs, setOpenTabs] = useState(() => ({
    critical: true,
    watch: false,
    healthy: false,
  }));
  const [showAllByTab, setShowAllByTab] = useState({});

  const classified = useMemo(() => {
    const groups = { critical: [], watch: [], healthy: [] };
    let totalUnits = 0;

    products.forEach(p => {
      const info = classifyProductStock(p);
      totalUnits += info.totalStock;
      groups[info.tier].push(info);
    });

    groups.critical.sort(
      (a, b) => a.totalStock - b.totalStock || a.minSizeStock - b.minSizeStock,
    );
    groups.watch.sort(
      (a, b) => a.totalStock - b.totalStock || a.minSizeStock - b.minSizeStock,
    );
    groups.healthy.sort((a, b) => b.totalStock - a.totalStock);

    return { groups, totalUnits, totalCount: products.length };
  }, [products]);

  const { groups, totalUnits, totalCount } = classified;
  const maxStock = Math.max(...products.map(p => classifyProductStock(p).totalStock), 20);

  const toggleTab = key => {
    setOpenTabs(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleShowAll = key => {
    setShowAllByTab(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setChartOpen(v => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: chartOpen }}
        accessibilityLabel={`Product stock chart, ${groups.critical.length} critical, ${groups.watch.length} low, ${groups.healthy.length} healthy`}
        style={styles.stockCardHeader}
      >
        <View style={styles.cardHeaderLeft}>
          <Chip
            Icon={Layers}
            tone={groups.critical.length > 0 ? 'danger' : 'blue'}
            size="md"
          />
          <View style={styles.flex1}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              Product stock
            </Text>
            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {totalCount} {totalCount === 1 ? 'product' : 'products'} ·{' '}
              {totalUnits.toLocaleString('en-IN')} units
            </Text>
          </View>
        </View>
        <View style={styles.stockHeaderRight}>
          {!!onOpenProducts && (
            <Pressable
              onPress={e => {
                e?.stopPropagation?.();
                onOpenProducts();
              }}
              hitSlop={8}
              style={styles.manageLinkBtn}
            >
              <Text style={styles.manageLinkText}>Manage</Text>
            </Pressable>
          )}
          <ChevronDown
            size={18}
            color="#6B7280"
            style={chartOpen ? styles.chevronOpen : undefined}
          />
        </View>
      </Pressable>

      {/* Proportional stock distribution bar chart */}
      {totalCount > 0 ? (
        <View style={styles.stockBarSection}>
          <View style={styles.stackedTrack}>
            {STOCK_TABS.map(tab => {
              const count = groups[tab.key].length;
              if (count === 0) return null;
              return (
                <View
                  key={tab.key}
                  style={[
                    styles.stackedSegment,
                    { flex: count, backgroundColor: tab.color },
                  ]}
                />
              );
            })}
          </View>
          <View style={styles.legendRow}>
            {STOCK_TABS.map(tab => (
              <Pressable
                key={tab.key}
                onPress={() => {
                  setChartOpen(true);
                  setOpenTabs(prev => ({ ...prev, [tab.key]: true }));
                }}
                style={[styles.legendPill, { backgroundColor: tab.softBg }]}
              >
                <View style={[styles.legendDot, { backgroundColor: tab.color }]} />
                <Text style={[styles.legendText, { color: tab.color }]}>
                  {tab.label} {groups[tab.key].length}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <CardEmptyState Icon={Package} label="No products found in catalog" />
      )}

      {/* 3 collapsible tabs based on stock number */}
      {chartOpen && totalCount > 0 && (
        <View style={styles.tabsAccordionWrap}>
          {STOCK_TABS.map(tab => {
            const TabIcon = tab.Icon;
            const list = groups[tab.key];
            const isOpen = !!openTabs[tab.key];
            const showAll = !!showAllByTab[tab.key];
            const visibleList = showAll ? list : list.slice(0, 5);

            return (
              <View key={tab.key} style={styles.tabGroup}>
                <Pressable
                  onPress={() => toggleTab(tab.key)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  accessibilityLabel={`${tab.label}, ${list.length} products`}
                  style={[styles.tabGroupHeader, isOpen && { backgroundColor: tab.softBg }]}
                >
                  <View style={[styles.tabIconDot, { backgroundColor: tab.badgeBg }]}>
                    <TabIcon size={14} color={tab.color} />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.tabGroupTitle}>{tab.label}</Text>
                    <Text style={styles.tabGroupRule} numberOfLines={1}>
                      {tab.rule}
                    </Text>
                  </View>
                  <View style={[styles.tabCountBadge, { backgroundColor: tab.badgeBg }]}>
                    <Text style={[styles.tabCountText, { color: tab.color }]}>
                      {list.length}
                    </Text>
                  </View>
                  <ChevronDown
                    size={16}
                    color="#6B7280"
                    style={isOpen ? styles.chevronOpen : undefined}
                  />
                </Pressable>

                {isOpen && (
                  <View style={styles.tabGroupBody}>
                    {list.length === 0 ? (
                      <Text style={styles.tabEmptyText}>{tab.empty}</Text>
                    ) : (
                      <>
                        {visibleList.map(({ product, sizes, totalStock }) => {
                          const barPct =
                            totalStock === 0
                              ? 4
                              : Math.max(8, Math.min(100, Math.round((totalStock / maxStock) * 100)));
                          return (
                            <Pressable
                              key={product._id}
                              onPress={onOpenProducts}
                              style={({ pressed }) => [
                                styles.stockItemRow,
                                pressed && styles.pressed,
                              ]}
                            >
                              <View style={styles.stockItemTop}>
                                <Text style={styles.stockItemName} numberOfLines={1}>
                                  {product.name}
                                </Text>
                                <View
                                  style={[
                                    styles.stockQtyPill,
                                    { backgroundColor: tab.badgeBg },
                                  ]}
                                >
                                  <Text style={[styles.stockQtyText, { color: tab.color }]}>
                                    {totalStock === 0 ? 'Out of stock' : `${totalStock} left`}
                                  </Text>
                                </View>
                              </View>

                              <View style={styles.itemBarTrack}>
                                <View
                                  style={[
                                    styles.itemBarFill,
                                    { width: `${barPct}%`, backgroundColor: tab.color },
                                  ]}
                                />
                              </View>

                              {sizes.length > 0 && (
                                <View style={styles.sizeChipsRow}>
                                  {sizes.map(s => {
                                    const isCritSize = s.stock <= CRITICAL_SIZE_THRESHOLD;
                                    const isWatchSize =
                                      !isCritSize && s.stock <= WATCH_SIZE_THRESHOLD;
                                    return (
                                      <View
                                        key={s.size}
                                        style={[
                                          styles.sizeChip,
                                          isCritSize && styles.sizeChipCrit,
                                          isWatchSize && styles.sizeChipWatch,
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.sizeChipText,
                                            isCritSize && { color: '#B91C1C' },
                                            isWatchSize && { color: '#B45309' },
                                          ]}
                                        >
                                          {s.size}: {s.stock}
                                        </Text>
                                      </View>
                                    );
                                  })}
                                </View>
                              )}
                            </Pressable>
                          );
                        })}
                        {list.length > 5 && (
                          <Pressable
                            onPress={() => toggleShowAll(tab.key)}
                            style={styles.showMoreBtn}
                          >
                            <Text style={styles.showMoreText}>
                              {showAll ? 'Show less' : `Show all ${list.length}`}
                            </Text>
                          </Pressable>
                        )}
                      </>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const RevenueTrendCard = ({ data = [] }) => {
  const chartW = useChartWidth();
  const chartH = 136;
  const padL = 8;
  const padR = 8;
  const padT = 10;
  const padB = 20;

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
            ? `Across ${data.length} active day${data.length === 1 ? '' : 's'}`
            : 'Paid orders over time'
        }
        right={
          growth !== null ? (
            <View
              style={[
                styles.trendPill,
                { backgroundColor: growth >= 0 ? '#DCFCE7' : '#FEE2E2' },
              ]}
            >
              {growth >= 0 ? (
                <TrendingUp size={12} color="#15803D" />
              ) : (
                <TrendingDown size={12} color="#DC2626" />
              )}
              <Text
                style={[
                  styles.trendPillText,
                  { color: growth >= 0 ? '#15803D' : '#DC2626' },
                ]}
              >
                {Math.abs(growth)}%
              </Text>
            </View>
          ) : null
        }
      />

      <View style={styles.insetPair}>
        <View style={styles.flex1}>
          <Text style={styles.insetLabel}>Period revenue</Text>
          <Text style={styles.insetVal} numberOfLines={1}>
            {formatINR(totalRevenue)}
          </Text>
        </View>
        <View style={styles.insetDivider} />
        <View style={styles.flex1}>
          <Text style={styles.insetLabel}>Avg. order value</Text>
          <Text style={styles.insetVal} numberOfLines={1}>
            {formatINR(aov)}
          </Text>
        </View>
      </View>

      {data.length === 0 ? (
        <CardEmptyState Icon={TrendingUp} label="No revenue recorded yet" />
      ) : (
        <Svg width={chartW} height={chartH}>
          <Defs>
            <LinearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#2563EB" stopOpacity="0.26" />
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
                y={chartH - 3}
                fontSize="10"
                fill="#64748B"
                textAnchor={points.length === 1 ? 'middle' : 'start'}
              >
                {points[0].period}
              </SvgText>
              {points.length > 1 && (
                <SvgText
                  x={points[points.length - 1].x}
                  y={chartH - 3}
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
        title="Category sales"
        subtitle="Revenue & units sold"
      />
      {data.length === 0 ? (
        <CardEmptyState
          Icon={Package}
          label="Sales by category will appear once orders come in"
        />
      ) : (
        <View style={styles.catList}>
          {data.map(d => {
            const pct = Math.max(6, Math.round(((d.revenue || 0) / maxRev) * 100));
            return (
              <View key={d.category} style={styles.catRow}>
                <View style={styles.catRowTop}>
                  <Text style={styles.catName}>{d.category}</Text>
                  <Text style={styles.catMeta}>
                    {formatINR(d.revenue)} · {d.unitsSold}u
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
  const chartH = 132;
  const maxUnits = Math.max(...bySize.map(s => s.unitsSold), 1);
  const barSlot = bySize.length ? chartW / bySize.length : chartW;
  const barW = Math.min(26, barSlot * 0.55);

  return (
    <View style={styles.card}>
      <CardHeader Icon={Ruler} title="Size demand" subtitle="Top sizes sold" />
      {data.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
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
        </ScrollView>
      )}

      {data.length === 0 ? (
        <CardEmptyState Icon={Ruler} label="No size demand data yet" />
      ) : bySize.length === 0 ? (
        <CardEmptyState Icon={Ruler} label={`No sales in "${active}" yet`} />
      ) : (
        <Svg width={chartW} height={chartH}>
          {bySize.map((d, i) => {
            const barH = Math.max(6, ((d.unitsSold || 0) / maxUnits) * (chartH - 38));
            const x = i * barSlot + (barSlot - barW) / 2;
            const y = chartH - 20 - barH;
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
                  y={chartH - 4}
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

const TopCustomersCard = ({ data = [] }) => (
  <View style={styles.card}>
    <CardHeader Icon={Crown} title="Top customers" subtitle="By order count" />
    {data.length === 0 ? (
      <CardEmptyState Icon={Crown} label="No repeat customers yet" />
    ) : (
      <View>
        {data.slice(0, 5).map((c, i) => (
          <View key={c.userId || c.username || i} style={[styles.custRow, i > 0 && styles.custBorder]}>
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
            <View style={styles.custOrdersPill}>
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
      const result = await loadAnalytics();
      setAnalytics(result.data);
      setFailed(result.partialError);
    } catch (err) {
      console.warn('Failed to fetch analytics', err?.message);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const errorBox = failed && (
    <View style={styles.errorBox} accessibilityRole="alert">
      <AlertCircle size={17} color="#DC2626" />
      <Text style={styles.errorText}>
        {analytics ? 'Some analytics could not be updated.' : 'Could not load analytics.'}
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
          <Pulse style={{ height: 180, borderRadius: 20 }} />
          <Pulse style={{ height: 140, borderRadius: 20 }} />
        </View>
      )
    );
  }

  const {
    revenueOverTime = [],
    revenueByCategory = [],
    sizeDemand = [],
    topCustomers = [],
    stats = {},
    products = [],
  } = analytics;

  const topCategory = revenueByCategory.length
    ? [...revenueByCategory].sort((a, b) => b.revenue - a.revenue)[0]
    : null;
  const topCustomer = topCustomers[0] || null;
  const totalUnits = revenueByCategory.reduce((a, d) => a + (d.unitsSold || 0), 0);

  const kpis = [
    {
      key: 'cat',
      Icon: Package,
      tone: 'blue',
      label: 'Top category',
      value: topCategory ? topCategory.category : '—',
      sub: topCategory ? formatINR(topCategory.revenue) : 'No sales yet',
      cap: true,
    },
    {
      key: 'units',
      Icon: TrendingUp,
      tone: 'green',
      label: 'Units sold',
      value: totalUnits || '—',
      sub: 'All categories',
    },
    {
      key: 'cust',
      Icon: Crown,
      tone: 'blue',
      label: 'Top customer',
      value: topCustomer ? topCustomer.username : '—',
      sub: topCustomer ? `${topCustomer.orderCount} orders` : 'No repeat buyers',
      cap: true,
    },
    {
      key: 'cancelled',
      Icon: Ban,
      tone: 'danger',
      label: 'Cancelled',
      value: stats?.cancelledOrders ?? '—',
      sub: 'All time orders',
    },
  ];

  return (
    <View style={styles.sectionGap}>
      {errorBox}

      <ProductStockCard products={products} onOpenProducts={onOpenProducts} />

      <View style={styles.kpiGrid}>
        {kpis.map(({ key, Icon, tone, label, value, sub, cap }) => (
          <View key={key} style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Chip Icon={Icon} tone={tone} size="sm" />
              <Text style={styles.kpiLabel} numberOfLines={1}>
                {label}
              </Text>
            </View>
            <Text style={[styles.kpiVal, cap && styles.capitalize]} numberOfLines={1}>
              {value}
            </Text>
            <Text style={styles.kpiSub} numberOfLines={1}>
              {sub}
            </Text>
          </View>
        ))}
      </View>

      <RevenueTrendCard data={revenueOverTime} />
      <CategoryRevenueCard data={revenueByCategory} />
      <SizeDemandCard data={sizeDemand} />
      <TopCustomersCard data={topCustomers} />
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  avatarInitialTop: { color: '#FFFFFF' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  errorText: { flexShrink: 1, marginRight: 'auto', fontSize: 13, fontWeight: '700', color: '#DC2626' },
  flex1: { flex: 1 },
  sectionGap: { gap: 10 },
  capitalize: { textTransform: 'capitalize' },

  /* 2x2 concise KPI grid */
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    flexGrow: 1,
    flexBasis: '45%',
    padding: 12,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    gap: 4,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kpiLabel: { flex: 1, fontSize: 12, fontWeight: '600', color: '#6B7280' },
  kpiVal: { fontSize: 17, fontWeight: '800', color: '#111827', marginTop: 2 },
  kpiSub: { fontSize: 11, color: '#6B7280' },

  /* Shared card */
  card: { padding: 14, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  cardSubtitle: { fontSize: 11, color: '#6B7280', marginTop: 1 },

  /* Product Stock collapsible card + 3 collapsible tabs */
  stockCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stockHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  manageLinkBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#EFF6FF' },
  manageLinkText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },

  stockBarSection: { gap: 8 },
  stackedTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    gap: 2,
  },
  stackedSegment: { height: '100%' },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 11, fontWeight: '700' },

  tabsAccordionWrap: { gap: 8, marginTop: 2 },
  tabGroup: { borderRadius: 14, borderWidth: 1, borderColor: '#EEF2F7', overflow: 'hidden', backgroundColor: '#FFFFFF' },
  tabGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
  },
  tabIconDot: { width: 28, height: 28, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabGroupTitle: { fontSize: 13, fontWeight: '700', color: '#111827' },
  tabGroupRule: { fontSize: 11, color: '#6B7280' },
  tabCountBadge: { minWidth: 24, height: 22, paddingHorizontal: 7, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabCountText: { fontSize: 11, fontWeight: '800' },

  tabGroupBody: { padding: 10, gap: 8, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  tabEmptyText: { fontSize: 12, color: '#9CA3AF', textAlign: 'center', paddingVertical: 8 },
  stockItemRow: { padding: 10, borderRadius: 12, backgroundColor: '#F8FAFC', gap: 6 },
  stockItemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stockItemName: { flex: 1, fontSize: 13, fontWeight: '700', color: '#1F2937' },
  stockQtyPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  stockQtyText: { fontSize: 11, fontWeight: '700' },
  itemBarTrack: { height: 5, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  itemBarFill: { height: '100%', borderRadius: 999 },
  sizeChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  sizeChip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  sizeChipCrit: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  sizeChipWatch: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  sizeChipText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  showMoreBtn: { alignItems: 'center', paddingVertical: 6 },
  showMoreText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },

  /* Revenue trend */
  trendPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  trendPillText: { fontSize: 11, fontWeight: '800' },
  insetPair: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: '#F8FAFC' },
  insetDivider: { width: 1, height: 28, backgroundColor: '#E2E8F0' },
  insetLabel: { fontSize: 11, color: '#6B7280' },
  insetVal: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 1 },

  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 20, gap: 6 },
  emptyLabel: { fontSize: 12, color: '#6B7280', textAlign: 'center', maxWidth: 220 },

  /* Category sales */
  catList: { gap: 9 },
  catRow: { gap: 4 },
  catRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  catName: { flexShrink: 1, fontSize: 13, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  catMeta: { fontSize: 12, fontWeight: '700', color: '#111827' },
  catBarTrack: { height: 7, borderRadius: 4, backgroundColor: '#EFF6FF', overflow: 'hidden' },
  catBarFill: { height: '100%', borderRadius: 4, backgroundColor: '#2563EB' },

  /* Size demand */
  pillRow: { flexDirection: 'row', gap: 6 },
  filterPill: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  filterPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterPillText: { fontSize: 11, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  filterPillTextActive: { color: '#FFFFFF' },

  /* Top customers */
  custRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  custBorder: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  avatarBadge: { width: 34, height: 34, borderRadius: 999, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' },
  avatarTop: { backgroundColor: '#2563EB' },
  avatarInitial: { fontSize: 13, fontWeight: '800', color: '#2563EB' },
  custName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  custSub: { fontSize: 11, color: '#6B7280', marginTop: 1 },
  custOrdersPill: { alignItems: 'flex-end' },
  custOrders: { fontSize: 14, fontWeight: '800', color: '#111827' },
  custOrdersLabel: { fontSize: 10, color: '#6B7280' },
});
