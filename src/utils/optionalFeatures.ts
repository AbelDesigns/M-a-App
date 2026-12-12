import type React from 'react';
import { ArrowLeftRight, HandCoins, Repeat, Target } from 'lucide-react';
import { OptionalFeatures } from '../types/budget';

export interface OptionalFeatureMeta {
  key: keyof OptionalFeatures;
  title: string;
  shortDesc: string;
  fullDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const OPTIONAL_FEATURES_CATALOG: readonly OptionalFeatureMeta[] = [
  {
    key: 'recurringExpenses',
    title: 'Gastos constantes',
    shortDesc: 'Aparta alquiler, internet o fijos antes del saldo libre.',
    fullDesc:
      'Separa alquiler, internet o fijos antes de tu saldo libre y márcalos como pagados.',
    icon: Repeat,
  },
  {
    key: 'savingsGoal',
    title: 'Meta de ahorro',
    shortDesc: 'Ponle nombre y objetivo a tu ahorro (ej. iPhone · $500).',
    fullDesc:
      'Personaliza un objetivo (ej. Comprar un iPhone · $500) con barra de avance y excedente.',
    icon: Target,
  },
  {
    key: 'p2pTracker',
    title: 'Cambios P2P con motivo',
    shortDesc: 'Registra cuánto cambiaste en P2P y en qué lo usaste.',
    fullDesc:
      'Añade la pestaña "P2P" al anotar gastos para recordar en qué usaste cada cambio.',
    icon: ArrowLeftRight,
  },
  {
    key: 'debtsTracker',
    title: 'Deudas pendientes',
    shortDesc: 'Anota lo que debes o te deben y lleva el control de abonos.',
    fullDesc:
      'Controla lo que debes o te deben, registra abonos parciales y márcalas como saldadas.',
    icon: HandCoins,
  },
];
