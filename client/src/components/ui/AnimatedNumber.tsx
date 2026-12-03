import { useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { formatCurrency } from '../../lib/format';
import { cn } from '../../lib/cn';

interface AnimatedNumberProps {
  value: string | number;
  className?: string;
  format?: (value: number) => string;
  duration?: number;
}

export function AnimatedNumber({
  value,
  className,
  format = formatCurrency
}: AnimatedNumberProps) {
  const numeric = typeof value === 'string' ? Number(value) : value;
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { stiffness: 90, damping: 24, mass: 0.7 });
  const display = useTransform(spring, (latest) => format(latest));

  useEffect(() => {
    motionValue.set(safeValue);
  }, [motionValue, safeValue]);

  return <motion.span className={cn('numeric inline-block', className)}>{display}</motion.span>;
}
