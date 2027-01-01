import type { ConfigurationSummary } from "@configurable-map/shared";

type Props = {
  items: ConfigurationSummary[];
  userId: string | null;
  activeId: string | undefined;
  onOpen: (id: string) => void;
};

export function ConfigurationList({ items, userId, activeId, onOpen }: Props) {
  const groups = [
    { title: "Default", items: items.filter((item) => item.isDefault), empty: null },
    {
      title: "Yours",
      items: items.filter((item) => item.owner?.id === userId),
      empty: "Nothing saved yet. Customise the open configuration to start one.",
    },
    {
      title: "Published by others",
      items: items.filter((item) => item.owner && item.owner.id !== userId),
      empty: "Nothing published by other users yet.",
    },
  ];

  return (
    <nav aria-label="Configurations">
      {groups.map((group) => (
        <section key={group.title} className="group">
          <h2>{group.title}</h2>
          {group.items.length === 0 && group.empty && <p className="hint">{group.empty}</p>}
          <ul>
            {group.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="list-item"
                  aria-current={item.id === activeId}
                  onClick={() => onOpen(item.id)}
                >
                  <span className="list-item-name">{item.name}</span>
                  <span className="hint">{describe(item, userId)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function describe(item: ConfigurationSummary, userId: string | null) {
  if (!item.owner) return "Predefined";
  if (item.owner.id !== userId) return `By ${item.owner.name}`;
  return item.visibility === "published" ? "Published" : "Private";
}
