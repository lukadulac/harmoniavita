"use client";
import React from "react";
import { useState } from "react";
import { Send, Loader2, CheckCircle } from "lucide-react";
import DropDownSelect from "@/components/DropDownSelect";
import { psychologists } from "@/lib/psychologists";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

interface FormData {
	psychologist: string;
	name: string;
	email: string;
	message: string;
}

type SubmitStatus = "success" | "error" | null;

const DEFAULT_ERROR = "Slanje poruke nije uspelo. Molimo pokušajte ponovo.";

// Separate component for the form that uses useSearchParams
const ContactForm: React.FC = () => {
	const [formData, setFormData] = useState<FormData>({
		psychologist: "",
		name: "",
		email: "",
		message: "",
	});
	const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
	const [submitStatus, setSubmitStatus] = useState<SubmitStatus>(null);
	const [errorMessage, setErrorMessage] = useState<string>(DEFAULT_ERROR);
	const [hvExtra, setHvExtra] = useState<string>("");
	const searchParams = useSearchParams();

	useEffect(() => {
		const raw = searchParams.get("psych");
		if (!raw) return;

		const decoded = decodeURIComponent(raw);
		const byId = psychologists.find((p) => String(p.id) === decoded);
		const byName = psychologists.find(
			(p) => p.name.toLowerCase() === decoded.toLowerCase()
		);
		const selectedName = byId?.name ?? byName?.name;

		if (selectedName) {
			setFormData((prev) => ({ ...prev, psychologist: selectedName }));
		}
	}, [searchParams]);

	const handleInputChange = (
		e: React.ChangeEvent<
			HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
		>
	) => {
		setFormData({
			...formData,
			[e.target.name]: e.target.value,
		});
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setIsSubmitting(true);
		setSubmitStatus(null);
		setErrorMessage(DEFAULT_ERROR);

		const selectedPsych = psychologists.find(
			(p) => p.name === formData.psychologist
		);

		try {
			const response = await fetch("/api/send-email", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					psychologistId: selectedPsych?.id,
					from: formData.email,
					senderName: formData.name,
					message: formData.message,
					hvExtra,
				}),
			});

			if (response.ok) {
				setSubmitStatus("success");
				setFormData({ psychologist: "", name: "", email: "", message: "" });
			} else {
				if (response.status === 429) {
					const data = await response.json();
					setErrorMessage(data.error);
				}
				setSubmitStatus("error");
			}
		} catch (error) {
			console.error("Error sending email:", error);
			setSubmitStatus("error");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<div className="bg-white rounded-xl lg:rounded-2xl shadow-xl p-4 sm:p-6 lg:p-8">
			{submitStatus === "success" ? (
				<div className="text-center py-8 sm:py-12">
					<div className="w-16 h-16 sm:w-20 sm:h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
						<CheckCircle className="w-8 h-8 sm:w-10 sm:h-10 text-green-600" />
					</div>
					<h3 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-2 sm:mb-3">
						Poruka Poslata!
					</h3>
					<p className="text-slate-600 mb-6 sm:mb-8 px-4">
						Javićemo Vam se u najkraćem mogućem roku.
					</p>
					<button
						onClick={() => setSubmitStatus(null)}
						className="bg-slate-800 text-white px-6 sm:px-8 py-2.5 sm:py-3 rounded-lg font-medium hover:bg-slate-700 transition-colors"
					>
						Pošalji Novu Poruku
					</button>
				</div>
			) : (
				<form
					onSubmit={handleSubmit}
					className="relative space-y-4 sm:space-y-6"
				>
					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">
							Izaberite Psihoterapeuta *
						</label>
						<div className="border rounded-lg">
							<DropDownSelect
								psychologists={psychologists}
								value={formData.psychologist}
								onChange={(value) =>
									setFormData({ ...formData, psychologist: value })
								}
								placeholder="-- Izaberite --"
							/>
						</div>
					</div>

					<div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
						<div>
							<label className="block text-sm font-medium text-slate-700 mb-2">
								Vaše Ime *
							</label>
							<input
								type="text"
								name="name"
								value={formData.name}
								onChange={handleInputChange}
								required
								className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-sm sm:text-base"
								placeholder="Petar Petrović"
							/>
						</div>
						<div>
							<label className="block text-sm font-medium text-slate-700 mb-2">
								Vaš Email *
							</label>
							<input
								type="email"
								name="email"
								value={formData.email}
								onChange={handleInputChange}
								required
								className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all text-sm sm:text-base"
								placeholder="petarpetrovic@gmail.com"
							/>
						</div>
					</div>

					<div>
						<label className="block text-sm font-medium text-slate-700 mb-2">
							Poruka *
						</label>
						<textarea
							name="message"
							value={formData.message}
							onChange={handleInputChange}
							required
							rows={5}
							className="w-full px-3 sm:px-4 py-2.5 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none text-sm sm:text-base"
							placeholder="Unesite Vašu poruku ovde..."
						/>
					</div>

					{submitStatus === "error" && (
						<div className="bg-red-50 border border-red-200 text-red-700 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-sm sm:text-base">
							{errorMessage}
						</div>
					)}

					<button
						type="submit"
						disabled={isSubmitting}
						className="w-full bg-slate-800 text-white px-4 sm:px-6 py-3 sm:py-4 rounded-lg font-medium hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl text-sm sm:text-base"
					>
						{isSubmitting ? (
							<>
								<Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
								Šaljem...
							</>
						) : (
							<>
								<Send className="w-4 h-4 sm:w-5 sm:h-5" />
								Pošalji Poruku
							</>
						)}
					</button>

					{/* Bot trap: off screen and skipped by keyboard and screen readers */}
					<div
						aria-hidden="true"
						className="absolute left-[-9999px] h-px w-px overflow-hidden"
					>
						<label htmlFor="hvExtra">Ostavite prazno</label>
						<input
							id="hvExtra"
							type="text"
							name="hvExtra"
							value={hvExtra}
							onChange={(e) => setHvExtra(e.target.value)}
							tabIndex={-1}
							autoComplete="off"
						/>
					</div>
				</form>
			)}
		</div>
	);
};
export default ContactForm;
