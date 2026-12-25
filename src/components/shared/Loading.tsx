import { Loader2 } from 'lucide-react';

type Props = {
  height?: string;
};

const Loading = ({ height }: Props) => {
  const style = height ? { height } : undefined;
  return (
    <div className="w-full h-full flex justify-center items-center" style={style}>
      <Loader2
        size={20}
        className="animate-spin text-muted-foreground motion-reduce:animate-none"
        aria-hidden
      />
    </div>
  );
};

export default Loading;
