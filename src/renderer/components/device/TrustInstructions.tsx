export function TrustInstructions() {
  const steps = [
    {
      number: 1,
      title: 'Look at your iPhone',
      description: 'A "Trust This Computer?" alert should appear on your device.'
    },
    {
      number: 2,
      title: 'Tap "Trust"',
      description: 'This allows the computer to access device information.'
    },
    {
      number: 3,
      title: 'Enter your passcode',
      description: 'If prompted, enter your iPhone passcode to confirm.'
    }
  ]

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-medium">Follow these steps:</h4>
      <ol className="space-y-3">
        {steps.map(step => (
          <li key={step.number} className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">
              {step.number}
            </span>
            <div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="text-xs text-muted-foreground">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground pt-2 border-t border-border">
        Not seeing the prompt? Try disconnecting and reconnecting your iPhone.
      </p>
    </div>
  )
}
