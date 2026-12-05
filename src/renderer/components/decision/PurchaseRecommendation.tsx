import { Check, X, AlertTriangle, ShieldAlert, TrendingDown, MessageSquare } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import type { PurchaseDecision, PurchaseRecommendation as RecommendationType } from '../../../shared/types/decision'

interface PurchaseRecommendationProps {
  decision: PurchaseDecision
}

function RecommendationBadge({ recommendation }: { recommendation: RecommendationType }) {
  const config = {
    'BUY': {
      label: 'BUY',
      description: 'This device looks good',
      bgColor: 'bg-green-500',
      textColor: 'text-white',
      icon: Check
    },
    'BUY_IF_DISCOUNTED': {
      label: 'BUY IF DISCOUNTED',
      description: 'Consider at a lower price',
      bgColor: 'bg-yellow-500',
      textColor: 'text-white',
      icon: TrendingDown
    },
    'FURTHER_VERIFICATION_REQUIRED': {
      label: 'VERIFY FIRST',
      description: 'More checks needed',
      bgColor: 'bg-amber-500',
      textColor: 'text-white',
      icon: AlertTriangle
    },
    'DO_NOT_BUY': {
      label: 'DO NOT BUY',
      description: 'Critical issues detected',
      bgColor: 'bg-red-500',
      textColor: 'text-white',
      icon: X
    }
  }

  const c = config[recommendation]
  const Icon = c.icon

  return (
    <div className={`${c.bgColor} ${c.textColor} p-6 rounded-xl text-center`}>
      <Icon className="h-12 w-12 mx-auto mb-3" />
      <h2 className="text-2xl font-bold">{c.label}</h2>
      <p className="text-sm opacity-90 mt-1">{c.description}</p>
    </div>
  )
}

interface ScoreCardProps {
  label: string
  score: number
  description?: string
}

function ScoreCard({ label, score, description }: ScoreCardProps) {
  const getScoreColor = () => {
    if (score >= 80) return 'text-green-600 dark:text-green-400'
    if (score >= 60) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  const getBarColor = () => {
    if (score >= 80) return 'bg-green-500'
    if (score >= 60) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  return (
    <div className="p-4 rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium">{label}</span>
        <span className={`text-lg font-bold ${getScoreColor()}`}>{score}</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full ${getBarColor()} transition-all duration-300`}
          style={{ width: `${score}%` }}
        />
      </div>
      {description && (
        <p className="text-xs text-muted-foreground mt-2">{description}</p>
      )}
    </div>
  )
}

interface ListSectionProps {
  title: string
  items: string[]
  variant: 'critical' | 'warning' | 'success'
  icon: React.ComponentType<{ className?: string }>
}

function ListSection({ title, items, variant, icon: Icon }: ListSectionProps) {
  if (items.length === 0) return null

  const colors = {
    critical: 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30',
    warning: 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/30',
    success: 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30'
  }

  const iconColors = {
    critical: 'text-red-600',
    warning: 'text-yellow-600',
    success: 'text-green-600'
  }

  return (
    <div className={`p-4 rounded-lg border ${colors[variant]}`}>
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`h-4 w-4 ${iconColors[variant]}`} />
        <h4 className="font-medium text-sm">{title}</h4>
      </div>
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-current flex-shrink-0" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PurchaseRecommendation({ decision }: PurchaseRecommendationProps) {
  return (
    <div className="space-y-6">
      {/* Main Recommendation Badge */}
      <RecommendationBadge recommendation={decision.recommendation} />

      {/* Score Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Score Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <ScoreCard
              label="Device Condition"
              score={decision.deviceConditionScore}
            />
            <ScoreCard
              label="Battery"
              score={decision.batteryConditionScore}
            />
            <ScoreCard
              label="Hardware"
              score={decision.hardwareConditionScore}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
            <div className="p-3 rounded-lg border border-border text-center">
              <span className="text-xs text-muted-foreground block">Risk Level</span>
              <span className={`font-medium text-sm capitalize ${
                decision.ownershipRiskLevel === 'low' ? 'text-green-600' :
                decision.ownershipRiskLevel === 'medium' ? 'text-yellow-600' :
                decision.ownershipRiskLevel === 'high' ? 'text-orange-600' : 'text-red-600'
              }`}>
                {decision.ownershipRiskLevel}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border text-center">
              <span className="text-xs text-muted-foreground block">Price</span>
              <span className={`font-medium text-sm capitalize ${
                decision.priceAttractiveness === 'excellent' ? 'text-green-600' :
                decision.priceAttractiveness === 'fair' ? 'text-blue-600' :
                decision.priceAttractiveness === 'overpriced' ? 'text-red-600' : 'text-muted-foreground'
              }`}>
                {decision.priceAttractiveness}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border text-center">
              <span className="text-xs text-muted-foreground block">Completeness</span>
              <span className="font-medium text-sm">{decision.inspectionCompleteness}%</span>
            </div>
            <div className="p-3 rounded-lg border border-border text-center">
              <span className="text-xs text-muted-foreground block">Confidence</span>
              <span className={`font-medium text-sm capitalize ${
                decision.confidenceLevel === 'high' ? 'text-green-600' :
                decision.confidenceLevel === 'medium' ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {decision.confidenceLevel}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Issues and Checks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ListSection
          title="Critical Issues"
          items={decision.criticalIssues}
          variant="critical"
          icon={ShieldAlert}
        />
        <ListSection
          title="Warnings"
          items={decision.warnings}
          variant="warning"
          icon={AlertTriangle}
        />
        <ListSection
          title="Passed Checks"
          items={decision.passedChecks}
          variant="success"
          icon={Check}
        />
      </div>

      {/* Price and Negotiation */}
      {(decision.suggestedPrice !== null || decision.negotiationStrategy) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Negotiation Tips
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {decision.suggestedPrice !== null && (
              <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
                <span className="text-sm text-muted-foreground">Suggested Fair Price</span>
                <div className="text-2xl font-bold text-primary">€{decision.suggestedPrice}</div>
              </div>
            )}
            {decision.negotiationStrategy && (
              <div className="text-sm text-muted-foreground">
                {decision.negotiationStrategy}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Reasoning */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Analysis Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {decision.reasoning}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
