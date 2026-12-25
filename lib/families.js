// The eleven kinds of question a chart can answer. meta.family uses one of these ids.
export const FAMILIES = [
  { id: 'comparison', name: 'Compare robots', ask: 'Who is better, and by how much?' },
  { id: 'ranking', name: 'Rank and pick', ask: 'Who comes first, and who do we choose?' },
  { id: 'distribution', name: 'See the spread', ask: 'What is normal, and what is unusual?' },
  { id: 'relationship', name: 'Find patterns', ask: 'What goes together, and what wins?' },
  { id: 'time', name: 'Follow change', ask: 'What is improving, and when?' },
  { id: 'composition', name: 'Break down points', ask: 'What is the score made of?' },
  { id: 'flow', name: 'Follow the flow', ask: 'What leads to what, and who meets whom?' },
  { id: 'field', name: 'Draw the field', ask: 'Where does it happen?' },
  { id: 'prediction', name: 'Predict and plan', ask: 'What is likely next, and how sure are we?' },
  { id: 'quality', name: 'Check the scouting', ask: 'Can we trust our own data?' },
  { id: 'cards', name: 'Drive-team cards', ask: 'What do we need to know in ten seconds?' },
]
export const familyName = (id) => FAMILIES.find((f) => f.id === id)?.name ?? id
