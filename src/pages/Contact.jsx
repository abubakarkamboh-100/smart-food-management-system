import { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import FormInput, { FormTextArea } from '../components/common/FormInput';
import Button from '../components/common/Button';

const initialForm = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export default function Contact() {
  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!formData.name.trim()) {
      nextErrors.name = 'Please enter your full name.';
    }
    if (!formData.email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!formData.subject.trim()) {
      nextErrors.subject = 'Please enter a subject.';
    }
    if (!formData.message.trim()) {
      nextErrors.message = 'Please enter your message.';
    } else if (formData.message.trim().length < 15) {
      nextErrors.message = 'Message should be at least 15 characters long.';
    }
    return nextErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitted(false);
      return;
    }
    setErrors({});
    setSubmitted(true);
    setFormData(initialForm);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Get In Touch"
        title="Contact Us"
        subtitle="Have questions about partnering as a food provider, registering an NGO, or learning more about our Final Year Project? Reach out to our team."
      />

      <section className="py-14 sm:py-18 bg-cream">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Contact Info Cards */}
            <div className="space-y-6 lg:col-span-5">
              <Card className="p-7">
                <h2 className="font-heading text-xl font-bold text-dark-green">
                  Contact Information
                </h2>
                <p className="mt-2 text-sm text-dark-green/75">
                  Reach out for platform demonstrations, NGO onboarding inquiries, or academic FYP
                  collaboration.
                </p>

                <div className="mt-6 space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark-green">Email</p>
                      <p className="text-sm text-dark-green/75">support@smartfoodsystem.org</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark-green">Phone</p>
                      <p className="text-sm text-dark-green/75">+92 (300) 000-0000</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark-green">Location</p>
                      <p className="text-sm text-dark-green/75">
                        Department of Computer Science, University FYP Lab
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-dark">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark-green">Support Hours</p>
                      <p className="text-sm text-dark-green/75">Monday – Friday, 9:00 AM – 5:00 PM</p>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Contact Form */}
            <div className="lg:col-span-7">
              <Card className="p-7 sm:p-9">
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Send Us a Message
                </h2>
                <p className="mt-1.5 text-sm text-dark-green/70">
                  All fields marked with <span className="text-red-600">*</span> are required.
                </p>

                {submitted && (
                  <div className="mt-6 flex items-start gap-3 rounded-xl border border-primary/25 bg-light-green p-4 text-sm text-dark-green">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                    <div>
                      <p className="font-semibold text-primary">Form Validated Successfully</p>
                      <p className="mt-0.5 text-dark-green/80">
                        Your inquiry passed client-side validation. Backend message submission will
                        be connected in Part 3.
                      </p>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormInput
                      label="Full Name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="e.g. Ayesha Khan"
                      error={errors.name}
                      required
                    />
                    <FormInput
                      label="Email Address"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                      error={errors.email}
                      required
                    />
                  </div>

                  <FormInput
                    label="Subject"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder="How can we help?"
                    error={errors.subject}
                    required
                  />

                  <FormTextArea
                    label="Message"
                    name="message"
                    rows={5}
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Write your message here (minimum 15 characters)..."
                    error={errors.message}
                    required
                  />

                  <div className="pt-2">
                    <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto">
                      <Send className="h-4 w-4" />
                      Send Message
                    </Button>
                  </div>
                </form>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
