export interface Psychologist {
	id: number;
	name: string;
	email: string;
	phone: string;
}

export const psychologists: Psychologist[] = [
	{
		id: 1,
		name: "Mirjana Pajić",
		email: "mirjanapajic40@gmail.com",
		phone: "+381 064 123 4567",
	},
	{
		id: 2,
		name: "Svetlana Belančić",
		email: "svetlanabelancic@gmail.com",
		phone: "+381 064 123 4568",
	},
];
