import React from 'react';
import { PageHeader } from '../components/tech/PageHeader';
import { RecoveryTimeline } from '../components/recovery/RecoveryTimeline';

export const RecoveryPage: React.FC = () => (
  <div className="horizon-recovery-page w-full space-y-8">
    <PageHeader
      title="Recovery"
      description="Horizon restores services in dependency order and stops for a person before any high-risk step. The services here are simulated."
      art="steps"
    />
    <RecoveryTimeline />
  </div>
);
