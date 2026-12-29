import { Zap } from 'lucide-react';
import React from 'react';

import { cn } from '~/lib/utils';
import Button from '~/ui/Button';
import Input from '~/ui/Input';
import Loading from '~/ui/Loading';
import SwitchThemed from '~/ui/Switch';

type PaneProps = {
  children: React.ReactNode;
  className?: string;
};

const Pane = ({ children, className }: PaneProps) => (
  <div className={cn('py-5', className)}>{children}</div>
);

function useToggle(initialState = false) {
  const [onoff, setonoff] = React.useState(initialState);
  const handleChange = React.useCallback(() => {
    setonoff((x) => !x);
  }, []);
  return [onoff, handleChange] as const;
}

function SwitchExample() {
  const [checked, handleChange] = useToggle(false);
  return <SwitchThemed checked={checked} onChange={handleChange} />;
}

function StyleGuide() {
  return (
    <div>
      <Pane>
        <SwitchExample />
      </Pane>
      <Pane>
        <Input />
      </Pane>
      <Pane>
        <Button text="Test Latency" start={<Zap size={16} />} />
        <Button text="Test Latency" start={<Zap size={16} />} isLoading />
        <Button label="Test Latency" />
        <Button label="Button Plain" kind="minimal" />
      </Pane>
      <Pane className="pl-5">
        <Loading />
      </Pane>
    </div>
  );
}

export default StyleGuide;
