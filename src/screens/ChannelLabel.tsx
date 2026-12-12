import type { Channel } from '../../shared/types.ts'

export function ChannelLabel({ channel }: { channel: Channel }) {
  return (
    <span className="channel">
      <img src={channel.icon} alt="" width="48" height="48" referrerPolicy="no-referrer" />
      <span className="channel-text">
        <strong>{channel.title}</strong>
        {channel.handle && <small>{channel.handle}</small>}
      </span>
    </span>
  )
}
