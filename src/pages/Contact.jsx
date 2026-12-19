import { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send, User } from 'lucide-react';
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
  const [avatarError, setAvatarError] = useState(false);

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
    window.location.href='mailto:smartfoodsystem.contact@gmail.com?subject='+encodeURIComponent(formData.subject)+'&body='+encodeURIComponent(formData.name+' <'+formData.email+'>\n'+formData.message);
    setSubmitted(true);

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
            {/* Developer Profile & Contact Info Card */}
            <div className="space-y-6 lg:col-span-5">
              <Card className="overflow-hidden border border-primary/15 bg-white p-7 shadow-sm">
                <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:text-left gap-5 pb-6 border-b border-primary/10">
                  <div className="relative h-24 w-24 shrink-0 rounded-full border-4 border-primary bg-light-green p-0.5 shadow-sm overflow-hidden flex items-center justify-center">
                    {!avatarError ? (
                      <img
                        src="/developer-avatar.png"
                        alt="Muhammad Abubakar Kamboh"
                        onError={() => setAvatarError(true)}
                        className="h-full w-full rounded-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-light-green text-primary">
                        <User className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <div>
                    <span className="inline-flex items-center rounded-full bg-light-green px-3 py-1 text-xs font-semibold text-primary">
                      Project Developer
                    </span>
                    <h2 className="mt-2 font-heading text-xl font-bold text-dark-green sm:text-2xl">
                      Muhammad Abubakar Kamboh
                    </h2>
                    <p className="mt-1 text-xs text-dark-green/70">
                      Smart Food Management System — Final Year Project
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-dark-green">Email</p>
                      <a
                        href="mailto:smartfoodsystem.contact@gmail.com"
                        className="text-sm text-primary hover:underline break-all"
                      >
                        smartfoodsystem.contact@gmail.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark-green">Phone</p>
                      <a
                        href="tel:+923174987606"
                        className="text-sm text-dark-green/80 hover:text-primary"
                      >
                        +92 317 4987606
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark-green">Location</p>
                      <p className="text-sm text-dark-green/80">
                        Lahore, Punjab, Pakistan
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-light-green text-primary">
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
                      <p className="font-semibold text-primary">Finish in your email app</p>
                      <p className="mt-0.5 text-dark-green/80">
                        Check the draft and press Send. If no email app opened, copy your message to the address shown here.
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
                      Open email draft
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
