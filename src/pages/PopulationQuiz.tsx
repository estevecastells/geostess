import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Users, TrendingUp, Award, BarChart3 } from "lucide-react";
import { useEffect } from "react";

export default function PopulationQuiz() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Population Quiz - Guess Country Populations | GeoStess";
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-secondary to-accent">
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto space-y-12">
          {/* Hero Section */}
          <section className="text-center space-y-6">
            <h1 className="text-5xl md:text-6xl font-bold text-white drop-shadow-lg">
              Population Guess Quiz
            </h1>
            <p className="text-xl md:text-2xl text-white/90 max-w-2xl mx-auto">
              Test your knowledge of world demographics and country populations
            </p>
            <Button
              onClick={() => navigate("/?mode=population")}
              size="lg"
              className="h-16 px-12 text-xl font-bold bg-white text-primary hover:bg-white/90 shadow-[var(--shadow-game)]"
            >
              Start Population Quiz →
            </Button>
          </section>

          {/* Features Grid */}
          <section className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Users className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Real Population Data</h3>
              <p className="text-muted-foreground">
                Based on 2024 population statistics for 65+ major countries around the world.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <Award className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Accuracy-Based Scoring</h3>
              <p className="text-muted-foreground">
                Earn up to 1000 points based on how close your population guess is to the actual number.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <TrendingUp className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Growth Rates & Stats</h3>
              <p className="text-muted-foreground">
                After each guess, see actual population, growth rates, and world percentage data.
              </p>
            </Card>
            <Card className="p-6 bg-card/80 backdrop-blur">
              <BarChart3 className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-xl font-bold mb-2">Educational Insights</h3>
              <p className="text-muted-foreground">
                Learn about population density, area, and demographic trends for each country.
              </p>
            </Card>
          </section>

          {/* SEO Content */}
          <article className="bg-card/80 backdrop-blur rounded-lg p-8 space-y-6">
            <h2 className="text-3xl font-bold">Learn World Demographics Through Play</h2>
            <p className="text-muted-foreground">
              The Population Guess Quiz transforms learning about world demographics into an engaging game. Instead of 
              memorizing numbers, you'll develop an intuitive understanding of how population sizes compare across different 
              countries. This interactive approach makes demographic data memorable and fun to learn.
            </p>
            
            <h3 className="text-2xl font-bold">How Population Scoring Works</h3>
            <p className="text-muted-foreground">
              Points are awarded based on percentage accuracy. The closer your guess is to the actual population, the more 
              points you earn. The scoring system accounts for both small and large countries fairly, making every guess 
              count. You'll also see hints like country area and population density to help you make educated guesses.
            </p>

            <h3 className="text-2xl font-bold">Why Study Population Statistics?</h3>
            <p className="text-muted-foreground">
              Understanding population sizes is crucial for comprehending global economics, politics, and social issues. 
              Countries with larger populations face different challenges than smaller nations. Our quiz helps you develop 
              this perspective through interactive learning that sticks with you.
            </p>

            <h3 className="text-2xl font-bold">Educational Benefits</h3>
            <ul className="space-y-2 text-muted-foreground list-disc list-inside">
              <li>Learn current population statistics for major world countries</li>
              <li>Understand relative population sizes and distributions</li>
              <li>Discover population density and growth rate patterns</li>
              <li>Perfect for geography, social studies, and economics students</li>
              <li>See each country's percentage of world population</li>
              <li>Track world rankings and demographic trends</li>
            </ul>

            <h3 className="text-2xl font-bold">2024 Population Data</h3>
            <p className="text-muted-foreground">
              Our quiz uses the latest 2024 population estimates, ensuring you're learning current, relevant data. 
              After each guess, you'll see not just the population, but also the country's world rank, growth rate, 
              and share of global population. This comprehensive data helps you understand each country's demographic 
              significance on the world stage.
            </p>
          </article>

          {/* CTA Section */}
          <section className="text-center py-8">
            <Card className="p-8 bg-card/80 backdrop-blur">
              <h2 className="text-3xl font-bold mb-4">Ready to Test Your Demographics Knowledge?</h2>
              <p className="text-muted-foreground mb-6 text-lg">
                Challenge yourself to guess populations of countries worldwide!
              </p>
              <Button
                onClick={() => navigate("/?mode=population")}
                size="lg"
                className="h-14 px-10 text-lg font-bold bg-gradient-to-r from-primary to-secondary"
              >
                Play Population Quiz Now
              </Button>
            </Card>
          </section>
        </div>
      </main>
    </div>
  );
}
