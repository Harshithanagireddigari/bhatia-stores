import { NextResponse } from "next/server";
import { db } from "@/db";
import { boqRequests } from "@/db/schema";
import { v4 as uuidv4 } from "uuid";
import { notifyAdmin } from "@/lib/notifications";
import { isRateLimited } from "@/lib/rate-limit";
import { sanitizeEmail, sanitizeString, sanitizeUrl } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (await isRateLimited(req, "boq-submit", 5, 15 * 60_000)) {
      return NextResponse.json(
        { error: "Too many quotation requests. Please try again later." },
        { status: 429 }
      );
    }

    const { name, email, phone, projectType, city, estimatedBudget, notes, fileUrl } =
      await req.json();

    const cleanName = sanitizeString(name, 100);
    const cleanEmail = sanitizeEmail(email);
    const cleanPhone = sanitizeString(phone, 20);
    const cleanProjectType = sanitizeString(projectType, 100);
    const cleanCity = sanitizeString(city, 100);

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanProjectType || !cleanCity) {
      return NextResponse.json(
        { error: "Valid name, email, phone, project type, and city are required." },
        { status: 400 }
      );
    }

    const newRequest = {
      id: uuidv4(),
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      projectType: cleanProjectType,
      city: cleanCity,
      estimatedBudget: estimatedBudget ? sanitizeString(estimatedBudget, 80) : null,
      notes: notes ? sanitizeString(notes, 1000) : null,
      fileUrl: fileUrl ? sanitizeUrl(fileUrl) || null : null,
      status: "pending",
    };

    await db.insert(boqRequests).values(newRequest);

    // Send admin notification & email alert
    await notifyAdmin({
      type: "boq_quote",
      title: `New BOQ Quote Request from ${newRequest.name}`,
      message: `${newRequest.name} (${newRequest.phone}, ${newRequest.city}) requested a BOQ quotation for a ${newRequest.projectType} project.`,
      link: "/admin/messages",
      details: {
        name: newRequest.name,
        email: newRequest.email,
        phone: newRequest.phone,
        city: newRequest.city,
        projectType: newRequest.projectType,
        estimatedBudget: newRequest.estimatedBudget,
      },
    });

    return NextResponse.json({
      message: "BOQ Quotation request submitted successfully. Our team will contact you within 24 hours.",
      id: newRequest.id,
    });
  } catch (error) {
    console.error("Error submitting BOQ request:", error);
    return NextResponse.json(
      { error: "Failed to submit BOQ quotation request." },
      { status: 500 }
    );
  }
}
